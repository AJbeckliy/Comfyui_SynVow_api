# -*- coding: utf-8 -*-
"""
SynVow Seedance 视频生成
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

_API_MODELS = [
    "seedance-2.0-mini",
    "seedance-2.0",
    "seedance-2.0-fast",
    "sd2.0-dj",
]
_MODELS = combo_models(_API_MODELS)
_DEFAULT_MODEL = "seedance-2.0-mini"
_RATIOS = ["adaptive", "16:9", "9:16", "4:3", "3:4", "1:1", "21:9"]
_DJ_RATIOS = _RATIOS[1:]
_DURATIONS = [str(i) for i in range(4, 16)]
_RES_4K = ["480p", "720p", "1080p", "4k"]
_RES_720 = _RES_4K[:2]
_RESOLUTIONS = _RES_4K
_DJ_MODEL = "sd2.0-dj"
_TAG = "Seedance"


def _clamp_duration(raw):
    try:
        n = int(float(raw))
    except Exception:
        n = 5
    return max(4, min(15, n))


def _normalize_resolution(model, resolution):
    allowed = _RES_4K if model in ("seedance-2.0", _DJ_MODEL) else _RES_720
    return resolution if resolution in allowed else "720p"


def _collect_refs(api_key, image_tensors, video_path, audio_path):
    image_urls = [upload_image(api_key, t) for t in (image_tensors or []) if t is not None]
    video_url = upload_media_file(api_key, video_path, "video") if video_path else ""
    audio_url = upload_media_file(api_key, audio_path, "audio") if audio_path else ""
    return image_urls, video_url, audio_url


def _put_refs(body, image_urls, video_url, audio_url, plural_av):
    if image_urls:
        body["image_urls"] = image_urls[:9]
    if video_url:
        body["video_urls" if plural_av else "video_url"] = [video_url] if plural_av else video_url
    if audio_url:
        body["audio_urls" if plural_av else "audio_url"] = [audio_url] if plural_av else audio_url


def _build_body(model, prompt, ratio, duration, resolution, with_audio,
                image_urls, video_url, audio_url):
    duration_n = _clamp_duration(duration)
    resolution = _normalize_resolution(model, resolution)
    dj = model == _DJ_MODEL
    if dj:
        body = {
            "model": model,
            "prompt": prompt,
            "duration": duration_n,
            "ratio": ratio if ratio in _DJ_RATIOS else _DJ_RATIOS[0],
            "resolution": resolution,
        }
    else:
        body = {
            "model": model,
            "prompt": prompt,
            "aspect_ratio": ratio or "adaptive",
            "duration": duration_n,
            "resolution": resolution,
            "with_audio": bool(with_audio),
        }
    _put_refs(body, image_urls, video_url, audio_url, dj)
    return body


def _run_once(api_key, prompt, model, ratio, duration, resolution, with_audio,
              image_tensors, video_path, audio_path, save_path="", filename=""):
    model = pick_model(model, _API_MODELS, _DEFAULT_MODEL)
    image_urls, video_url, audio_url = _collect_refs(api_key, image_tensors, video_path, audio_path)
    body = _build_body(
        model, prompt, ratio, duration, resolution, with_audio,
        image_urls, video_url, audio_url,
    )
    task_id, consumption_id = submit_edit_async(api_key, body, _TAG)
    url = poll_edit_task(api_key, task_id, model, _TAG, consumption_id=consumption_id)
    path = download_video(url, task_id, save_path, prefix="seedance", filename=filename) or ""
    return path, url, task_id, model


class SynVowSeedance:
    FUNCTION = "generate_video"
    CATEGORY = "💫SynVow_api/api/视频"
    DESCRIPTION = "SynVow Seedance"
    RETURN_TYPES = ("STRING", "STRING", "STRING")
    RETURN_NAMES = ("video_path", "video_url", "task_info")
    IS_CHANGED = staticmethod(is_changed_by_inputs)

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "model": (_MODELS, {"default": _MODELS[0]}),
                "ratio": (_RATIOS, {"default": "adaptive"}),
                "duration": (_DURATIONS, {"default": "5"}),
                "resolution": (_RESOLUTIONS, {"default": "720p"}),
                "with_audio": ("BOOLEAN", {"lazy": True, "default": True}),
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

    def check_lazy_status(self, model, with_audio=None, **kwargs):
        if pick_model(model, _API_MODELS, _DEFAULT_MODEL) == _DJ_MODEL:
            return []
        return ["with_audio"] if with_audio is None else []

    def generate_video(self, prompt, model, ratio, duration, resolution, with_audio, seed=0,
                       image_1=None, image_2=None, image_3=None, image_4=None,
                       image_5=None, image_6=None, image_7=None, image_8=None, image_9=None,
                       video_path="", audio_path="", filename="", save_path=""):
        api_key = synvow_auth.read_api_key()
        tensors = [t for t in [image_1, image_2, image_3, image_4, image_5,
                               image_6, image_7, image_8, image_9] if t is not None]
        try:
            path, url, task_id, used_model = _run_once(
                api_key, prompt, model, ratio, duration, resolution, with_audio,
                tensors, video_path, audio_path, save_path, filename,
            )
            info = json.dumps({
                **video_download_status(path), "task_id": task_id,
                "model": used_model, "video_url": url, "video_path": path, "seed": seed,
            }, ensure_ascii=False)
            return (path, url, info)
        finally:
            synvow_auth.refresh_balance()


NODE_CLASS_MAPPINGS = {
    "SynVowSeedance": SynVowSeedance,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowSeedance": "SynVow Seedance",
}
