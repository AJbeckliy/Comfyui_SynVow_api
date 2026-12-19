# -*- coding: utf-8 -*-
"""SynVow Seedance 视频生成。"""

from . import synvow_auth
from .model_display import combo_models, pick_model
from .media_common import (
    run_video_task,
    is_changed_by_inputs,
    upload_image,
    upload_media_file,
)

_RATIOS = ["adaptive", "16:9", "9:16", "4:3", "3:4", "1:1", "21:9"]
_RESOLUTIONS = ["480p", "720p", "1080p", "4k"]


def _rule(resolutions, *, is_20=False, discount=False, images=21):
    return {
        "resolutions": resolutions,
        "ratios": _RATIOS[1:] if discount else _RATIOS,
        "seconds": 15 if is_20 else 30,
        "images": 9 if is_20 else images,
        "plural": discount or not is_20,
        "prefix": "seedance" if is_20 else "seedance25",
        "audio": None if discount else ("with_audio" if is_20 else "generate_audio"),
        "ratio": "ratio" if discount else ("aspect_ratio" if is_20 else "size"),
    }


_RULES = {
    "sd2.6-ch": _rule(_RESOLUTIONS[1:], discount=True),
    "sd2.6-flash-ch": _rule(_RESOLUTIONS[1:3], discount=True, images=9),
    "doubao-seedance-2.5": _rule(_RESOLUTIONS),
    "seedance-2-5-flash": _rule(_RESOLUTIONS[:2]),
    "sd2.5-dj": _rule(_RESOLUTIONS, discount=True),
    "seedance-2.0": _rule(_RESOLUTIONS, is_20=True),
    "seedance-2.0-mini": _rule(_RESOLUTIONS[:2], is_20=True),
    "seedance-2.0-fast": _rule(_RESOLUTIONS[:2], is_20=True),
    "sd2.0-dj": _rule(_RESOLUTIONS, is_20=True, discount=True),
}
_MODELS = combo_models(_RULES)
_IMAGE_NAMES = tuple(f"image_{i}" for i in range(1, max(r["images"] for r in _RULES.values()) + 1))
_DURATIONS = [str(i) for i in range(4, max(r["seconds"] for r in _RULES.values()) + 1)]


def _model(name):
    model = pick_model(name, _RULES)
    if not model:
        raise ValueError("请选择有效的 Seedance 模型")
    return model


def _build_body(model, prompt, ratio, duration, resolution, image_urls, video_url, audio_url, with_audio):
    rule = _RULES[model]
    body = {
        "model": model,
        "prompt": prompt or "",
        "resolution": resolution if resolution in rule["resolutions"] else "720p",
        "duration": max(4, min(rule["seconds"], int(duration))),
        rule["ratio"]: ratio if ratio in rule["ratios"] else rule["ratios"][0],
    }
    if rule["audio"]:
        body[rule["audio"]] = bool(with_audio)
    if image_urls:
        body["image_urls"] = image_urls[:rule["images"]]
    for key, url in (("video_url", video_url), ("audio_url", audio_url)):
        if not url:
            continue
        if rule["plural"]:
            body[key + "s"] = [url]
        else:
            body[key] = url
    return body


class SynVowSeedance:
    FUNCTION = "generate_video"
    CATEGORY = "💫SynVow_api/api/视频"
    DESCRIPTION = "SynVow Seedance"
    RETURN_TYPES = ("STRING", "STRING", "STRING")
    RETURN_NAMES = ("video_path", "video_url", "task_info")
    IS_CHANGED = staticmethod(is_changed_by_inputs)

    @classmethod
    def INPUT_TYPES(cls):
        optional = {name: ("IMAGE", {"lazy": True}) for name in _IMAGE_NAMES}
        for name in ("video_path", "audio_path", "filename", "save_path"):
            optional[name] = ("STRING", {"multiline": False, "default": ""})
        return {
            "required": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "model": (_MODELS, {"default": _MODELS[0], "sv_rules": dict(zip(_MODELS, _RULES.values()))}),
                "ratio": (_RATIOS, {"default": "16:9"}),
                "duration": (_DURATIONS, {"default": "5"}),
                "resolution": (_RESOLUTIONS, {"default": "720p"}),
                "with_audio": ("BOOLEAN", {"lazy": True, "default": True}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": optional,
        }

    def check_lazy_status(self, model, with_audio=None, **inputs):
        rule = _RULES[_model(model)]
        active = _IMAGE_NAMES[:rule["images"]]
        pending = [name for name in active if name in inputs and inputs[name] is None]
        if rule["audio"] and with_audio is None:
            pending.append("with_audio")
        return pending

    def generate_video(self, prompt, model, ratio, duration, resolution, with_audio=True, seed=0, **kwargs):
        model = _model(model)
        rule = _RULES[model]
        api_key = synvow_auth.read_api_key()
        try:
            images = (kwargs.get(name) for name in _IMAGE_NAMES[:rule["images"]])
            body = _build_body(
                model, prompt, ratio, duration, resolution,
                [upload_image(api_key, img) for img in images if img is not None],
                upload_media_file(api_key, kwargs.get("video_path"), "video"),
                upload_media_file(api_key, kwargs.get("audio_path"), "audio"),
                with_audio,
            )
            return run_video_task(api_key, body, "Seedance", rule["prefix"], seed, kwargs)
        finally:
            synvow_auth.refresh_balance()


NODE_CLASS_MAPPINGS = {
    "SynVowSeedance": SynVowSeedance,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowSeedance": "SynVow Seedance",
}
