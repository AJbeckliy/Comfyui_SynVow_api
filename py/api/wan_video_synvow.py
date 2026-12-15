# -*- coding: utf-8 -*-
"""
SynVow wan-video 视频生成
"""
import json

from . import synvow_auth
from .model_display import combo_models, pick_model
from .media_common import (
    video_download_status,
    download_video,
    is_changed_by_inputs,
    poll_edit_task,
    submit_edit_async,
    upload_image,
    upload_media_file,
)

_WAN_WD = "wan3.0-video-wd"
_WAN_QY = "wan3.0-video-qy"
_WAN_CH = "happywan-ch"
_WAN_PRIME = "happywan-Prime-ch"
_API_MODELS = [_WAN_CH, _WAN_PRIME, _WAN_WD, _WAN_QY]
_DEFAULT_MODEL = _WAN_CH
_MODELS = combo_models(_API_MODELS)
_MAX_IMAGES = 9
_WD_RESOLUTIONS = ["480P", "720P", "1080P"]
_CH_RESOLUTIONS = ["480p", "720p", "1080p", "4k"]
_RESOLUTIONS = ["480P", "720P", "1080P", "4k", "480p", "720p", "1080p"]
_SIZES = ["16:9", "4:3", "1:1", "3:4", "9:16"]
_DURATIONS = [str(i) for i in range(2, 46)]
_DEFAULT_RESOLUTION = "720P"
_DEFAULT_SIZE = "16:9"
_DEFAULT_DURATION = 5
_TAG = "WanVideo"


def _normalize_model(model):
    return pick_model(model, _API_MODELS, _DEFAULT_MODEL)


def _is_ch(model):
    return model in (_WAN_CH, _WAN_PRIME)


def _is_qy(model):
    return model == _WAN_QY


def _duration_min(model):
    return 4 if model == _WAN_PRIME else 2


def _duration_max(model):
    return 45 if _is_ch(model) else 30


def _normalize_size(raw):
    return raw if raw in _SIZES else _DEFAULT_SIZE


def _normalize_resolution(model, raw):
    if _is_ch(model):
        v = str(raw or "").lower()
        return v if v in _CH_RESOLUTIONS else "720p"
    v = str(raw or "").upper()
    if v == "4K":
        v = "1080P"
    return v if v in _WD_RESOLUTIONS else _DEFAULT_RESOLUTION


def _clamp_duration(model, raw):
    lo, hi = _duration_min(model), _duration_max(model)
    try:
        n = int(float(raw))
    except Exception:
        n = _DEFAULT_DURATION
    return max(lo, min(hi, n))


def _build_body(prompt, model, resolution, size, duration, image_urls, video_urls, audio_urls, audio=True):
    model = _normalize_model(model)
    size = _normalize_size(size)
    resolution = _normalize_resolution(model, resolution)
    duration = _clamp_duration(model, duration)
    images = [u for u in (image_urls or []) if u][:_MAX_IMAGES]
    videos = [u for u in (video_urls or []) if u][:1]
    audios = [u for u in (audio_urls or []) if u][:1]

    if _is_qy(model):
        media = (
            [{"type": "reference_image", "url": u} for u in images]
            + [{"type": "reference_audio", "url": u} for u in audios]
            + [{"type": "reference_video", "url": u} for u in videos]
        )
        inp = {"prompt": prompt or ""}
        if media:
            inp["media"] = media
        return {
            "model": model,
            "input": inp,
            "parameters": {
                "resolution": resolution,
                "ratio": size,
                "duration": duration,
                "audio": audio is not False,
            },
        }

    body = {
        "model": model,
        "prompt": prompt or "",
        "resolution": resolution,
        "duration": duration,
    }
    if _is_ch(model):
        body["ratio"] = size
    else:
        body["size"] = size
        body["audio"] = audio is not False
    if images:
        body["image_urls"] = images
    if videos:
        body["video_urls"] = videos
    if audios:
        body["audio_urls"] = audios
    return body


def _run_once(api_key, prompt, model, resolution, size, duration,
              image_tensors, video_path, audio_path, save_path="", filename="", audio=True):
    if not (prompt or "").strip():
        raise ValueError("wan-video 请输入提示词")
    image_urls = [upload_image(api_key, t) for t in (image_tensors or []) if t is not None][:_MAX_IMAGES]
    video_url = upload_media_file(api_key, video_path, "video") if video_path else ""
    audio_url = upload_media_file(api_key, audio_path, "audio") if audio_path else ""
    body = _build_body(
        prompt.strip(), model, resolution, size, duration,
        image_urls, [video_url] if video_url else [], [audio_url] if audio_url else [],
        audio=audio,
    )
    used_model = body.get("model") or _DEFAULT_MODEL
    task_id, consumption_id = submit_edit_async(api_key, body, _TAG)
    url = poll_edit_task(api_key, task_id, used_model, _TAG, consumption_id=consumption_id)
    path = download_video(url, task_id, save_path, prefix="wan", filename=filename) or ""
    return path, url, task_id, used_model


class SynVowWanVideo:
    FUNCTION = "generate_video"
    CATEGORY = "💫SynVow_api/api/视频"
    DESCRIPTION = "SynVow wan-video"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "model": (_MODELS, {"default": _MODELS[0]}),
                "size": (_SIZES, {"default": _DEFAULT_SIZE}),
                "duration": (_DURATIONS, {"default": str(_DEFAULT_DURATION)}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "audio": ("BOOLEAN", {"lazy": True, "default": True}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "image_1": ("IMAGE",), "image_2": ("IMAGE",), "image_3": ("IMAGE",),
                "image_4": ("IMAGE",), "image_5": ("IMAGE",), "image_6": ("IMAGE",),
                "image_7": ("IMAGE",), "image_8": ("IMAGE",), "image_9": ("IMAGE",),
                "video_path": ("STRING", {"default": "", "multiline": False, "placeholder": "参考视频本地路径或 URL"}),
                "audio_path": ("STRING", {"default": "", "multiline": False, "placeholder": "参考音频本地路径或 URL"}),
                "filename": ("STRING", {"multiline": False, "default": ""}),
                "save_path": ("STRING", {"multiline": False, "default": ""}),
            },
        }

    RETURN_TYPES = ("STRING", "STRING", "STRING")
    RETURN_NAMES = ("video_path", "video_url", "task_info")

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        return is_changed_by_inputs(**kwargs)

    def check_lazy_status(self, model, audio=None, **kwargs):
        if _is_ch(_normalize_model(model)):
            return []
        return ["audio"] if audio is None else []

    def generate_video(self, prompt, model, size, duration, resolution, audio=True, seed=0,
                       image_1=None, image_2=None, image_3=None, image_4=None,
                       image_5=None, image_6=None, image_7=None, image_8=None, image_9=None,
                       video_path="", audio_path="", filename="", save_path=""):
        api_key = synvow_auth.read_api_key()
        tensors = [t for t in [image_1, image_2, image_3, image_4, image_5,
                               image_6, image_7, image_8, image_9] if t is not None]
        try:
            path, url, task_id, used_model = _run_once(
                api_key, prompt, model, resolution, size, duration,
                tensors, video_path, audio_path, save_path, filename, audio=audio,
            )
            info = json.dumps({
                **video_download_status(path), "task_id": task_id,
                "model": used_model, "video_url": url, "video_path": path, "seed": seed,
            }, ensure_ascii=False)
            return (path, url, info)
        finally:
            synvow_auth.refresh_balance()


NODE_CLASS_MAPPINGS = {
    "SynVowWanVideo": SynVowWanVideo,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowWanVideo": "SynVow wan-video",
}
