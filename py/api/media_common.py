"""
SynVow 媒体公共工具：上传、下载、异步任务提交/轮询
"""
import concurrent.futures
import threading
from contextvars import ContextVar
import hashlib
import io
import json
import os
import re
import time

import comfy.model_management as mm
import folder_paths
import numpy as np
import requests
import torch
from PIL import Image

from . import synvow_auth

DIRECT_API_BASE = "https://service.synvow.com/api/v1"
EDIT_SUBMIT_URL = f"{DIRECT_API_BASE}/api/models/image/edit"
EDIT_POLL_URL = f"{DIRECT_API_BASE}/api/models/tasks"
RH_UPLOAD_URL = "https://www.runninghub.cn/openapi/v2/media/upload/binary"
RH_MEDIA_UPLOAD_KEY = "ea54df10603e41eea4fb5f0b7610ad92"
_RH_RETRY_DELAYS = (0.8, 1.6)

_SUCCESS = ("SUCCESS", "SUCCEED", "SUCCEEDED", "COMPLETED", "COMPLETE", "DONE", "FINISH", "FINISHED")
_FAILURE = ("FAILURE", "FAILED", "FAIL", "ERROR", "EXCEPTION", "CANCELED", "CANCELLED", "EXPIRED")


_batch_cancel = ContextVar("synvow_batch_cancel", default=None)


def check_interrupted():
    cancel = _batch_cancel.get()
    if cancel is not None and cancel.is_set():
        raise mm.InterruptProcessingException()
    try:
        mm.throw_exception_if_processing_interrupted()
    except mm.InterruptProcessingException:
        if cancel is not None:
            cancel.set()
        raise


def run_media_batch(worker, items, limit=8):
    if not items:
        return []
    cancel = threading.Event()

    def run(item):
        check_interrupted()
        return worker(item)

    with concurrent.futures.ThreadPoolExecutor(
        max_workers=min(limit, len(items)), initializer=_batch_cancel.set, initargs=(cancel,)
    ) as executor:
        return list(executor.map(run, items))


def is_changed_by_inputs(**kwargs):
    key = json.dumps({k: str(v) for k, v in kwargs.items()}, sort_keys=True, ensure_ascii=False)
    return hashlib.md5(key.encode()).hexdigest()


def _mime_for_name(fname):
    ext = os.path.splitext(fname or "")[1].lower().lstrip(".")
    return {
        "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
        "webp": "image/webp", "bmp": "image/bmp", "gif": "image/gif",
        "mp3": "audio/mpeg", "wav": "audio/wav", "ogg": "audio/ogg",
        "flac": "audio/flac", "aac": "audio/aac", "m4a": "audio/mp4",
        "mp4": "video/mp4", "mov": "video/quicktime", "avi": "video/x-msvideo",
        "mkv": "video/x-matroska", "webm": "video/webm", "flv": "video/x-flv",
    }.get(ext, "application/octet-stream")


def _is_transient_upload_error(err):
    msg = str(err).lower()
    return any(s in msg for s in ("timeout", "timed out", "deadline", "network", "connection", "temporar")) or bool(
        re.search(r"status(?: code)?[=: ]+5\d\d|\b5\d\d\b", msg)
    )


def _parse_rh_download_url(payload):
    if not isinstance(payload, dict):
        return ""
    code = payload.get("code")
    if code is not None and int(code) != 0:
        raise RuntimeError(payload.get("message") or payload.get("msg") or f"上传文件失败: code={code}")
    data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
    return str(data.get("download_url") or data.get("downloadUrl") or "")


def _rh_upload_bytes(fname, content, mime):
    last_error = None
    for attempt in range(len(_RH_RETRY_DELAYS) + 1):
        check_interrupted()
        try:
            res = requests.post(
                RH_UPLOAD_URL,
                headers={"Authorization": f"Bearer {RH_MEDIA_UPLOAD_KEY}"},
                files={"file": (fname, content, mime)},
                timeout=180,
            )
            if res.status_code >= 500:
                raise RuntimeError(f"HTTP {res.status_code}")
            payload = res.json() if res.text.strip() else {}
            if res.status_code != 200:
                raise RuntimeError(f"HTTP {res.status_code} | {str(payload)[:200]}")
            url = _parse_rh_download_url(payload)
            if not url:
                raise RuntimeError(f"上传响应中无 download_url: {str(payload)[:200]}")
            return url
        except Exception as e:
            last_error = e
            if attempt >= len(_RH_RETRY_DELAYS) or not _is_transient_upload_error(e):
                raise
            time.sleep(_RH_RETRY_DELAYS[attempt])
    raise last_error


def _image_tensor_to_upload(img_tensor):
    arr = (img_tensor[0].cpu().numpy() * 255).clip(0, 255).astype(np.uint8)
    if arr.ndim == 2:
        im = Image.fromarray(arr, mode="L")
    elif arr.shape[-1] == 4:
        im = Image.fromarray(arr, mode="RGBA")
    else:
        im = Image.fromarray(arr[..., :3], mode="RGB")
    buf = io.BytesIO()
    if im.mode in ("RGBA", "LA", "P"):
        im.save(buf, format="PNG")
        return buf.getvalue(), "image.png", "image/png"
    im.convert("RGB").save(buf, format="JPEG", quality=90)
    return buf.getvalue(), "image.jpg", "image/jpeg"


def upload_image(api_key, img_tensor):
    check_interrupted()
    content, fname, mime = _image_tensor_to_upload(img_tensor)
    return _rh_upload_bytes(fname, content, mime)


def upload_images(api_key, image_bytes_list):
    urls = []
    for i, raw in enumerate(image_bytes_list):
        urls.append(_rh_upload_bytes(f"image_{i}.jpg", raw, "image/jpeg"))
    return urls


def upload_media_file(api_key, file_path, media_type="video"):
    path = (file_path or "").strip()
    if not path:
        return ""
    if path.startswith(("http://", "https://")):
        return path
    if not os.path.isfile(path):
        raise FileNotFoundError(f"{media_type} 文件不存在: {path}")
    fname = os.path.basename(path) or ("ref.mp4" if media_type == "video" else "ref.mp3")
    mime = _mime_for_name(fname)
    with open(path, "rb") as f:
        content = f.read()
    return _rh_upload_bytes(fname, content, mime)


def _resolve_output_dir(save_path=""):
    output_dir = save_path.strip() if save_path and save_path.strip() else ""
    if not output_dir:
        try:
            output_dir = folder_paths.get_output_directory()
        except Exception:
            output_dir = ""
    if not output_dir:
        output_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "output")
    os.makedirs(output_dir, exist_ok=True)
    return output_dir


def _unique_path(output_dir, fname):
    base, ext = os.path.splitext(fname)
    candidate = fname
    counter = 1
    while os.path.exists(os.path.join(output_dir, candidate)):
        candidate = f"{base}({counter}){ext}"
        counter += 1
    return os.path.join(output_dir, candidate)


def download_media(url, task_id, save_path="", prefix="file", default_ext=".mp4",
                   max_retries=3, filename="", audio_exts=False):
    output_dir = _resolve_output_dir(save_path)
    if filename and filename.strip():
        fname = filename.strip()
        lower = fname.lower()
        if audio_exts:
            if not lower.endswith((".mp3", ".wav", ".m4a", ".ogg", ".flac")):
                fname += ".mp3"
        elif not lower.endswith(default_ext):
            fname += default_ext
    else:
        fname = f"{prefix}_{str(task_id)[:8].replace(':', '_')}{default_ext}"
    media_path = _unique_path(output_dir, fname)
    for attempt in range(max_retries):
        try:
            res = requests.get(url, timeout=120, stream=True)
            if res.status_code == 200:
                with open(media_path, "wb") as f:
                    for chunk in res.iter_content(chunk_size=1024 * 1024):
                        if chunk:
                            f.write(chunk)
                return media_path
        except Exception as e:
            print(f"[{prefix}] download failed ({attempt+1}/{max_retries}): {e}")
        if attempt < max_retries - 1:
            time.sleep(3)
    return None


def video_download_status(path):
    if path:
        return {"status": "SUCCESS"}
    return {"status": "DOWNLOAD_FAILED", "message": "视频已生成，本地下载失败，请使用 video_url 取回"}


def download_video(video_url, task_id, save_path="", prefix="video", max_retries=3, filename=""):
    return download_media(
        video_url, task_id, save_path=save_path, prefix=prefix,
        default_ext=".mp4", max_retries=max_retries, filename=filename,
    )


def download_audio(audio_url, task_id, save_path="", prefix="audio", max_retries=3, filename=""):
    return download_media(
        audio_url, task_id, save_path=save_path, prefix=prefix,
        default_ext=".mp3", max_retries=max_retries, filename=filename, audio_exts=True,
    )


def _task_ids(record):
    if not isinstance(record, dict):
        return []
    ids = [record.get(k) for k in ("task_id", "taskId", "taskID")]
    generic = str(record.get("id") or "").strip()
    if generic.startswith("task_") or re.fullmatch(r"\d+-[0-9a-fA-F]{8}-[0-9a-fA-F-]{4,}", generic):
        ids.append(generic)
    if isinstance(record.get("task_ids"), list):
        ids.extend(record["task_ids"])
    return [str(v).strip() for v in ids if isinstance(v, (str, int)) and str(v).strip()]


def parse_task_id(data):
    if isinstance(data, str):
        text = data.strip()
        if text.startswith(("{", "[")):
            try:
                return parse_task_id(json.loads(text))
            except ValueError:
                return ""
        return text
    if isinstance(data, list):
        for item in data:
            task_id = parse_task_id(item)
            if task_id:
                return task_id
    if isinstance(data, dict):
        ids = _task_ids(data)
        if ids:
            return ids[0]
        for key in ("output", "data", "sourceData", "task"):
            nested = data.get(key)
            if isinstance(nested, (dict, list)) or (key == "data" and isinstance(nested, str)):
                task_id = parse_task_id(nested)
                if task_id:
                    return task_id
    return ""


def submission_ids(data):
    task_id = parse_task_id(data)
    if not task_id:
        raise RuntimeError("提交响应缺少任务 ID，请先核对消费记录，避免重复提交")
    if not isinstance(data, dict):
        return task_id, ""
    inner = data.get("data")
    if isinstance(inner, list):
        inner = next((item for item in inner if isinstance(item, dict) and task_id in _task_ids(item)), {})
    consumption_id = data.get("consumption_id")
    if isinstance(inner, dict):
        consumption_id = consumption_id or inner.get("consumption_id")
    return task_id, str(consumption_id or "")


def _record_ids(record):
    ids = _task_ids(record)
    if not ids and isinstance(record, dict):
        ids = _task_ids(record.get("task")) or _task_ids(record.get("output"))
    return ids


def select_task_payload(data, task_id):
    """有任务列表时只取匹配项，单个任务可以不回显 ID。"""
    wanted = str(task_id).strip()
    if not wanted:
        return None
    ids = _record_ids(data)
    if ids and wanted not in ids:
        return None
    source = data.get("sourceData")
    source_data = source.get("data") if isinstance(source, dict) else source
    for items in (data.get("tasks"), data.get("data"), data.get("results"), source_data):
        if not isinstance(items, list) or not items:
            continue
        # 普通多图结果也可能放在 data 或 results 数组中。
        candidates = [item for item in items if isinstance(item, dict)
                      and (_record_ids(item) or _poll_status_label(item))]
        if not candidates:
            continue
        for item in candidates:
            if wanted in _record_ids(item):
                return select_task_payload(item, wanted)
        if len(items) == 1 and not _record_ids(candidates[0]):
            return select_task_payload(candidates[0], wanted)
        return None
    body = data.get("data")
    if isinstance(body, dict):
        selected = select_task_payload(body, wanted)
        if selected is not body or _poll_status_label(body) or not _poll_status_label(data):
            return selected
    return data


_URL_FIELD_KEYS = (
    "result_url", "image_url", "imageUrl", "video_url", "video",
    "mp4_url", "official_video_url", "stable_video_url", "audio_urls",
    "cld2VideoUrl", "result_file", "audio_url", "audioUrl", "cld2AudioUrl",
)
_NEST_FIELD_KEYS = (
    "content", "images", "results", "data", "result", "output", "outputs",
    "sourceData", "task", "task_result", "videos", "resultImages", "items", "audios", "music",
)


def extract_result_urls(value):
    """从任务结果里取出全部 http(s) 资源 URL（图/视/音通用，去重保序）。"""
    out, seen = [], set()

    def add(u):
        if isinstance(u, str) and u.startswith(("http://", "https://")) and u not in seen:
            seen.add(u)
            out.append(u)

    def walk(v):
        if not v:
            return
        if isinstance(v, str):
            add(v)
            return
        if isinstance(v, list):
            for item in v:
                walk(item)
            return
        if not isinstance(v, dict):
            return
        before = len(out)
        for key in _URL_FIELD_KEYS:
            walk(v.get(key))
        walk(v.get("image_urls") or v.get("grid_image_url"))
        for key in _NEST_FIELD_KEYS:
            walk(v.get(key))
        if len(out) == before:
            walk(v.get("url"))

    walk(value)
    return out


def extract_result_url(value):
    urls = extract_result_urls(value)
    return urls[0] if urls else ""


def unpack_list_input(v):
    if isinstance(v, (list, tuple)):
        return v[0] if v else None
    return v


def normalize_prompts(prompts_list, fallback=""):
    if isinstance(prompts_list, list):
        prompts = [str(p).strip() for p in prompts_list if p is not None and str(p).strip()]
    elif prompts_list and str(prompts_list).strip():
        prompts = [str(prompts_list).strip()]
    else:
        prompts = []
    if not prompts and fallback is not None and str(fallback).strip():
        prompts = [str(fallback).strip()]
    return prompts or [""]


def blank_image(h=1024, w=1024):
    return torch.zeros((1, h, w, 3), dtype=torch.float32)


def download_image_tensor(img_url, tag="image", retries=3, preserve_alpha=False):
    short = f"...{img_url[-24:]}" if len(img_url) > 24 else img_url
    print(f"[{tag}] 开始下载: {short}")
    for attempt in range(retries):
        try:
            check_interrupted()
            r = requests.get(img_url, timeout=120)
            r.raise_for_status()
            img = Image.open(io.BytesIO(r.content)).convert("RGBA" if preserve_alpha else "RGB")
            arr = np.array(img).astype(np.float32) / 255.0
            print(f"[{tag}] 下载成功 ({attempt + 1}/{retries}): {short} 尺寸={img.width}x{img.height}")
            return torch.from_numpy(arr).unsqueeze(0)
        except Exception as e:
            print(f"[{tag}] 下载失败 ({attempt + 1}/{retries}): {short} 错误={e}")
            if attempt < retries - 1:
                time.sleep(3 * (attempt + 1))
    return None


def download_image_batch(image_urls, tag="image", preserve_alpha=False):
    def download(url):
        return download_image_tensor(url, tag, preserve_alpha=preserve_alpha) if url else None

    images = run_media_batch(download, image_urls, limit=4)
    failed = sum(1 for url, image in zip(image_urls, images) if url and image is None)
    ref = next((t for t in images if t is not None), None)
    shape = ref.shape if ref is not None else (1, 1024, 1024, 4 if preserve_alpha else 3)
    for i, image in enumerate(images):
        if image is None:
            images[i] = torch.zeros(shape, dtype=torch.float32)
            if preserve_alpha:
                images[i][..., 3] = 1
    return images, failed


def image_batch_status(urls, total, download_failed):
    # 每个失败任务只占一个 None，成功任务可返回多张图片。
    missing = urls.count(None)
    generated = len(urls) - missing
    downloaded = generated - download_failed
    state = "已完成" if downloaded else "[ERROR] 无可用图片"
    summary = f"{state} 任务 {total - missing}/{total}，生成 {generated} 张，下载成功 {downloaded} 张"
    if download_failed:
        summary += f"，下载失败 {download_failed} 张"
    return summary


def stack_image_tensors(image_urls, tag="image", preserve_alpha=False):
    tensors, failed = download_image_batch(image_urls, tag, preserve_alpha)
    if failed:
        raise RuntimeError(f"[{tag}] 生成成功，但有 {failed} 张图片下载失败，请在消费记录中取回")
    if not tensors:
        return blank_image()
    h, w = tensors[0].shape[1], tensors[0].shape[2]
    resized = []
    for t in tensors:
        if t.shape[1] != h or t.shape[2] != w:
            pil = Image.fromarray((t[0].cpu().numpy() * 255).clip(0, 255).astype(np.uint8))
            pil = pil.resize((w, h), Image.LANCZOS)
            t = torch.from_numpy(np.array(pil).astype(np.float32) / 255.0).unsqueeze(0)
        resized.append(t)
    return torch.cat(resized, dim=0)


def submit_edit_async(api_key, body, tag):
    check_interrupted()
    headers = synvow_auth.make_api_headers(api_key)
    print(f"[{tag}] 提交: model={body.get('model')}")
    res = requests.post(
        EDIT_SUBMIT_URL, headers=headers, params={"async": "true"},
        json=body, timeout=120,
    )
    if res.status_code == 401:
        raise RuntimeError("API Key 无效或已过期，请重新登录")
    data = res.json() if res.text.strip() else {}
    if res.status_code not in (200, 202):
        raise Exception(f"提交失败 ({res.status_code}): {data.get('message') or str(data)[:200]}")
    task_id, consumption_id = submission_ids(data)
    print(f"[{tag}] task_id=...{task_id[-8:]}")
    return task_id, consumption_id


def _poll_status_label(inner):
    for record in (inner.get("task"), inner, inner.get("output")):
        if not isinstance(record, dict):
            continue
        for key in ("state", "status", "task_status", "taskStatus"):
            raw = record.get(key)
            if raw is None or not str(raw).strip():
                continue
            text = str(raw).strip().upper()
            if text in ("1", "已完成", "成功"):
                return "SUCCESS"
            if text in ("2", "-1", "失败"):
                return "FAILURE"
            return text
    nested = inner.get("data")
    if isinstance(nested, dict):
        return _poll_status_label(nested)
    return ""


def _task_failure(record):
    if not isinstance(record, dict):
        return ""
    status = _poll_status_label(record)
    if (status in _FAILURE or re.fullmatch(r"[45]\d{2}", status)
            or re.match(r"^(?:FAILURE|FAILED|ERROR|EXCEPTION)[:_ -]", status)
            or re.search(r"\bSTATUS\s*[:=]?\s*[45]\d{2}\b", status)):
        return record.get("fail_reason") or record.get("error") or record.get("statusMessage") or status
    return (_task_failure(record.get("task")) or _task_failure(record.get("data"))
            or _task_failure(record.get("output")))


def poll_edit_task(api_key, task_id, model, tag, consumption_id="", timeout=2700, interval=5,
                   check_success=None, check_failed=None, pick_url=None, fail_soft=False,
                   extra_body=None, wait_fn=None):
    """
    check_success(inner) -> (done: bool, label: str)
    check_failed(inner) -> (failed: bool, label: str)
    pick_url(inner) 只读取已匹配的任务，返回一个或多个结果。
    fail_soft=True 时超时/失败/无 URL 返回 None，不抛异常。
    """
    headers = synvow_auth.make_api_headers(api_key)
    body = {"task_id": task_id, "model": model, "response": "url"}
    if consumption_id:
        body["consumption_id"] = consumption_id
    if extra_body:
        body.update(extra_body)

    def fail(message):
        if fail_soft:
            print(f"[{tag}] {message}")
            return None
        raise RuntimeError(f"[{tag}] {message}")

    start = time.monotonic()
    delay = interval
    failures = 0
    while True:
        check_interrupted()
        remaining = timeout - (time.monotonic() - start)
        if remaining <= 0:
            return fail(f"轮询超时 ({timeout}s)")
        wait = min(delay, remaining)
        cancel = _batch_cancel.get()
        if wait_fn:
            wait_fn(wait)
        elif cancel is None:
            time.sleep(wait)
        else:
            cancel.wait(wait)
        check_interrupted()
        if time.monotonic() - start >= timeout:
            return fail(f"轮询超时 ({timeout}s)")
        delay = interval
        try:
            res = requests.post(EDIT_POLL_URL, headers=headers, json=body, timeout=30)
            if res.status_code in (408, 429) or res.status_code >= 500:
                failures += 1
                if failures >= 3:
                    return fail(f"连续轮询失败 HTTP {res.status_code}")
                delay = max(interval, 10)
                continue
            if res.status_code != 200:
                return fail(f"轮询失败 HTTP {res.status_code}")
            data = res.json()
        except requests.exceptions.SSLError:
            return fail("证书验证失败，请检查网络和证书配置")
        except (requests.RequestException, ValueError) as exc:
            failures += 1
            if failures >= 3:
                return fail(f"连续轮询失败: {exc}")
            print(f"[{tag}] 轮询异常: {exc}")
            continue
        failures = 0
        if isinstance(data, list):
            data = {"data": data}
        if not isinstance(data, dict):
            return fail("轮询响应格式错误")
        if re.fullmatch(r"[45]\d{2}", str(data.get("code"))):
            return fail(data.get("message") or f"轮询失败 {data['code']}")
        inner = select_task_payload(data, task_id)
        if inner is None:
            continue
        label = _poll_status_label(inner)
        elapsed = int(time.monotonic() - start)
        print(f"[{tag}] ...{task_id[-8:]} status={label or '(无状态)'} ({elapsed}s)")
        failure = _task_failure(inner)
        if failure:
            return fail(failure)
        if check_failed:
            failed, reason = check_failed(inner)
            if failed:
                return fail(reason)
        if label in _SUCCESS or (check_success and check_success(inner)[0]):
            result = pick_url(inner) if pick_url else extract_result_url(inner)
            return result or fail("任务成功但无结果 URL")


def run_video_task(api_key, body, tag, prefix, seed, kwargs):
    used_model = body["model"]
    task_id, consumption_id = submit_edit_async(api_key, body, tag)
    url = poll_edit_task(api_key, task_id, used_model, tag, consumption_id=consumption_id)
    path = download_video(
        url, task_id, kwargs.get("save_path") or "", prefix=prefix,
        filename=kwargs.get("filename") or "",
    ) or ""
    info = json.dumps({
        **video_download_status(path),
        "task_id": task_id,
        "model": used_model,
        "video_url": url,
        "video_path": path,
        "seed": seed,
    }, ensure_ascii=False)
    return (path, url, info)
