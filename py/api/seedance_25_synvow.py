# -*- coding: utf-8 -*-
"""SynVow Seedance 2.5 视频生成。"""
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

_API_MODELS = ["doubao-seedance-2.5", "seedance-2-5-flash", "sd2.5-dj"]
_DEFAULT_MODEL = "doubao-seedance-2.5"
_MODELS = combo_models(_API_MODELS)
_RATIOS = ["adaptive", "16:9", "9:16", "4:3", "3:4", "1:1", "21:9"]
_DJ_RATIOS = _RATIOS[1:]
_RESOLUTIONS = ["480p", "720p", "1080p", "4k"]
_FLASH_RESOLUTIONS = _RESOLUTIONS[:2]
_DJ_MODEL = "sd2.5-dj"
_FLASH_MODEL = "seedance-2-5-flash"
_DURATIONS = [str(i) for i in range(4, 31)]
_IMAGE_SLOTS = 21
_TAG = "Seedance25"


def _clamp_duration(raw):
    try:
        n = int(float(raw))
    except (TypeError, ValueError):
        n = 5
    return max(4, min(30, n))


def _build_body(model, prompt, ratio, duration, resolution, image_urls, video_url, audio_url, generate_audio):
    model = pick_model(model, _API_MODELS, _DEFAULT_MODEL)
    dj = model == _DJ_MODEL
    body = {
        "model": model,
        "prompt": prompt or "",
        "resolution": (
            resolution if resolution in (_FLASH_RESOLUTIONS if model == _FLASH_MODEL else _RESOLUTIONS) else "720p"
        ),
        "duration": _clamp_duration(duration),
    }
    if dj:
        body["ratio"] = ratio if ratio in _DJ_RATIOS else _DJ_RATIOS[0]
    else:
        body["generate_audio"] = bool(generate_audio)
        body["size"] = ratio if ratio in _RATIOS else "adaptive"
    if image_urls:
        body["image_urls"] = image_urls
    if video_url:
        body["video_urls"] = [video_url]
    if audio_url:
        body["audio_urls"] = [audio_url]
    return body


class SynVowSeedance25:
    FUNCTION = "generate_video"
    CATEGORY = "💫SynVow_api/api/视频"
    DESCRIPTION = "SynVow Seedance 2.5"
    RETURN_TYPES = ("STRING", "STRING", "STRING")
    RETURN_NAMES = ("video_path", "video_url", "task_info")
    IS_CHANGED = staticmethod(is_changed_by_inputs)

    @classmethod
    def INPUT_TYPES(cls):
        optional = {f"image_{i}": ("IMAGE",) for i in range(1, _IMAGE_SLOTS + 1)}
        optional.update({
            "video_path": ("STRING", {"multiline": False, "default": ""}),
            "audio_path": ("STRING", {"multiline": False, "default": ""}),
            "filename": ("STRING", {"multiline": False, "default": ""}),
            "save_path": ("STRING", {"multiline": False, "default": ""}),
        })
        return {
            "required": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "model": (_MODELS, {"default": _MODELS[0]}),
                "ratio": (_RATIOS, {"default": "adaptive"}),
                "duration": (_DURATIONS, {"default": "5"}),
                "resolution": (_RESOLUTIONS, {"default": "720p"}),
                "generate_audio": ("BOOLEAN", {"lazy": True, "default": True}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": optional,
        }

    def check_lazy_status(self, model, generate_audio=None, **kwargs):
        if pick_model(model, _API_MODELS, _DEFAULT_MODEL) == _DJ_MODEL:
            return []
        return ["generate_audio"] if generate_audio is None else []

    def generate_video(self, prompt, model, ratio, duration, resolution, generate_audio=True, seed=0, **kwargs):
        api_key = synvow_auth.read_api_key()
        try:
            tensors = [kwargs.get(f"image_{i}") for i in range(1, _IMAGE_SLOTS + 1)]
            video_path = kwargs.get("video_path") or ""
            audio_path = kwargs.get("audio_path") or ""
            image_urls = [upload_image(api_key, t) for t in tensors if t is not None]
            video_url = upload_media_file(api_key, video_path, "video") if video_path else ""
            audio_url = upload_media_file(api_key, audio_path, "audio") if audio_path else ""
            body = _build_body(
                model, prompt, ratio, duration, resolution, image_urls, video_url, audio_url, generate_audio,
            )
            used_model = body["model"]
            task_id, consumption_id = submit_edit_async(api_key, body, _TAG)
            url = poll_edit_task(api_key, task_id, used_model, _TAG, consumption_id=consumption_id)
            path = download_video(
                url, task_id, kwargs.get("save_path") or "", prefix="seedance25",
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
        finally:
            synvow_auth.refresh_balance()


NODE_CLASS_MAPPINGS = {
    "SynVowSeedance25": SynVowSeedance25,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowSeedance25": "SynVow Seedance 2.5",
}
