# -*- coding: utf-8 -*-
"""SynVow Doubao 语音合成 1.0 / seed-audio-1.5"""
import json
import os

import torch
from comfy_extras.nodes_audio import load as load_audio_file

from . import synvow_auth
from .model_display import combo_models, pick_model
from .media_common import (
    download_audio,
    is_changed_by_inputs,
    poll_edit_task,
    submit_edit_async,
    upload_media_file,
)

_MODEL_10 = "doubao-seed-audio-1.0"
_MODEL_15 = "seed-audio-1-5"
_API_MODELS = [_MODEL_15, _MODEL_10]
_MODELS = combo_models(_API_MODELS)
_FORMATS = ["wav", "mp3"]
_SAMPLE_RATES_WAV = [8000, 16000, 24000, 32000, 40000, 44100, 48000]
_SAMPLE_RATES_MP3 = [8000, 16000, 24000, 32000, 44100, 48000]
_SAMPLE_RATE_CHOICES = [str(n) for n in _SAMPLE_RATES_WAV]
_MODES = ["文生音频", "多模态参考", "音频分轨", "视频翻配"]
_MODE_TO_SV = {
    "文生音频": "text",
    "多模态参考": "reference",
    "音频分轨": "separate",
    "视频翻配": "dubbing",
}
_DUB_LANGS = [
    "zh", "en", "ja", "ko", "de", "fr", "pt-BR", "th", "id", "vi",
    "ms", "fil", "it", "ru", "nl", "pl", "tr", "sv", "es-ES", "es-MX",
    "ar", "pt-PT", "fi", "da", "no", "cs", "hu", "el", "ro", "hi",
]
_TAG = "DoubaoAudio"


def _is_15(model):
    return model == _MODEL_15


def _sv_mode(raw):
    return _MODE_TO_SV.get(raw, "text")


def _clamp_sample_rate(model, fmt, rate):
    allowed = _SAMPLE_RATES_MP3 if (_is_15(model) or fmt == "mp3") else _SAMPLE_RATES_WAV
    fallback = 44100 if _is_15(model) else 24000
    try:
        n = int(float(rate))
    except (TypeError, ValueError):
        n = fallback
    return n if n in allowed else fallback


def _clamp_int(raw, lo, hi, default=0):
    try:
        n = int(float(raw))
    except (TypeError, ValueError):
        n = default
    return max(lo, min(hi, n))


def _empty_audio():
    return {"waveform": torch.zeros((1, 1, 1), dtype=torch.float32), "sample_rate": 44100}


def _load_audio(path):
    if not path or not os.path.isfile(path):
        return _empty_audio()
    waveform, sample_rate = load_audio_file(path)
    return {"waveform": waveform.unsqueeze(0), "sample_rate": int(sample_rate)}


def _seed15_limits(mode):
    if mode == "reference":
        return 6, 1
    if mode == "separate":
        return 1, 0
    if mode == "dubbing":
        return 0, 1
    return 0, 0


def _seed15_content(mode, text, audio_urls, video_urls):
    content = []
    if mode != "dubbing" and text:
        content.append({"type": "text", "text": text})
    audio_cap, video_cap = _seed15_limits(mode)
    videos = (video_urls or [])[:video_cap]
    audios = (audio_urls or [])[:audio_cap]
    video_role = "dubbing_video" if mode == "dubbing" else "reference_video"
    audio_role = "separate_audio" if mode == "separate" else "reference_audio"
    if mode in ("reference", "dubbing"):
        for url in videos:
            content.append({"type": "video_url", "video_url": {"url": url}, "role": video_role})
    if mode in ("reference", "separate"):
        for url in audios:
            content.append({"type": "audio_url", "audio_url": {"url": url}, "role": audio_role})
    return content


def _build_body(model, prompt, fmt, sample_rate, speech_rate, loudness_rate, pitch_rate,
                audio_urls, video_urls=None, audio_mode="文生音频", target_language="zh"):
    fmt = "mp3" if fmt == "mp3" else "wav"
    text = (prompt or "").strip()
    if not _is_15(model):
        body = {
            "model": model,
            "text_prompt": text or None,
            "format": fmt,
            "sample_rate": _clamp_sample_rate(model, fmt, sample_rate),
            "speech_rate": _clamp_int(speech_rate, -50, 100),
            "loudness_rate": _clamp_int(loudness_rate, -50, 100),
            "pitch_rate": _clamp_int(pitch_rate, -12, 12),
        }
        if audio_urls:
            body["audio_url"] = audio_urls
        return body

    mode = _sv_mode(audio_mode)
    body = {
        "model": model,
        "content": _seed15_content(mode, text, audio_urls or [], video_urls or []),
        "output_format": fmt,
        "sv_style": mode,
    }
    if mode in ("text", "reference"):
        body["audio_config"] = {
            "sample_rate": _clamp_sample_rate(model, fmt, sample_rate),
            "speech_rate": _clamp_int(speech_rate, -50, 100),
            "loudness_rate": _clamp_int(loudness_rate, -50, 100),
            "pitch_rate": _clamp_int(pitch_rate, -12, 12),
        }
    if mode == "dubbing":
        lang = target_language if target_language in _DUB_LANGS else "zh"
        body["dubbing_config"] = {"target_language": lang}
    return body


def _validate_15(mode, text, audio_paths, video_paths):
    if mode == "text":
        if not text:
            raise ValueError("seed-audio-1.5 文生音频请输入提示词")
    elif mode == "reference":
        if not audio_paths and not video_paths:
            raise ValueError("seed-audio-1.5 多模态参考至少要有音频或视频之一")
    elif mode == "separate":
        if not audio_paths:
            raise ValueError("seed-audio-1.5 音频分轨需要 1 条音频")
    elif mode == "dubbing":
        if not video_paths:
            raise ValueError("seed-audio-1.5 视频翻配需要 1 条视频")


class SynVowDoubaoAudio:
    FUNCTION = "generate_audio"
    CATEGORY = "💫SynVow_api/api/音频"
    DESCRIPTION = "SynVow Doubao 语音 / seed-audio-1.5"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model": (_MODELS, {"default": _MODELS[0]}),
                "audio_mode": (_MODES, {"lazy": True, "default": "文生音频"}),
                "prompt": ("STRING", {"lazy": True, "multiline": True, "default": ""}),
                "format": (_FORMATS, {"default": "wav"}),
                "sample_rate": (_SAMPLE_RATE_CHOICES, {"lazy": True, "default": "44100"}),
                "speech_rate": ("INT", {"lazy": True, "default": 0, "min": -50, "max": 100}),
                "loudness_rate": ("INT", {"lazy": True, "default": 0, "min": -50, "max": 100}),
                "pitch_rate": ("INT", {"lazy": True, "default": 0, "min": -12, "max": 12}),
                "target_language": (_DUB_LANGS, {"lazy": True, "default": "zh"}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "audio_path_1": ("STRING", {"lazy": True, "multiline": False, "default": ""}),
                "audio_path_2": ("STRING", {"lazy": True, "multiline": False, "default": ""}),
                "audio_path_3": ("STRING", {"lazy": True, "multiline": False, "default": ""}),
                "audio_path_4": ("STRING", {"lazy": True, "multiline": False, "default": ""}),
                "audio_path_5": ("STRING", {"lazy": True, "multiline": False, "default": ""}),
                "audio_path_6": ("STRING", {"lazy": True, "multiline": False, "default": ""}),
                "video_path": ("STRING", {"lazy": True, "multiline": False, "default": "", "placeholder": "参考/翻配视频路径或 URL"}),
                "filename": ("STRING", {"multiline": False, "default": ""}),
                "save_path": ("STRING", {"multiline": False, "default": ""}),
            },
        }

    RETURN_TYPES = ("AUDIO", "STRING", "STRING", "STRING")
    RETURN_NAMES = ("audio", "audio_path", "audio_url", "task_info")
    IS_CHANGED = staticmethod(is_changed_by_inputs)

    def check_lazy_status(self, model, **inputs):
        seed15 = _is_15(pick_model(model, _API_MODELS, _MODEL_15))
        if seed15 and inputs.get("audio_mode") is None:
            return ["audio_mode"]
        mode = _sv_mode(inputs.get("audio_mode")) if seed15 else "reference"
        audio_cap, video_cap = _seed15_limits(mode) if seed15 else (3, 0)
        active = [f"audio_path_{i}" for i in range(1, audio_cap + 1)]
        if video_cap:
            active.append("video_path")
        active.append("target_language" if mode == "dubbing" else "prompt")
        if mode in ("text", "reference"):
            active.extend(["sample_rate", "speech_rate", "loudness_rate", "pitch_rate"])
        return [key for key in active if key in inputs and inputs[key] is None]

    def generate_audio(self, model, audio_mode, prompt, format, sample_rate, speech_rate, loudness_rate,
                       pitch_rate, target_language="zh", seed=0,
                       audio_path_1="", audio_path_2="", audio_path_3="",
                       audio_path_4="", audio_path_5="", audio_path_6="",
                       video_path="", filename="", save_path=""):
        del seed
        api_key = synvow_auth.read_api_key()
        try:
            model = pick_model(model, _API_MODELS, _MODEL_15)
            mode = _sv_mode(audio_mode)
            audio_cap, video_cap = _seed15_limits(mode) if _is_15(model) else (3, 0)
            slots = (audio_path_1, audio_path_2, audio_path_3, audio_path_4, audio_path_5, audio_path_6)
            audio_paths = [p for p in slots[:audio_cap] if (p or "").strip()]
            video_paths = [video_path] if video_cap and (video_path or "").strip() else []
            if _is_15(model):
                _validate_15(mode, (prompt or "").strip(), audio_paths, video_paths)
            elif not (prompt or "").strip() and not audio_paths:
                raise ValueError("Doubao语音：请输入提示词，或接入参考音频（最多 3 段）")

            audio_urls = [upload_media_file(api_key, p, "audio") for p in audio_paths]
            video_urls = [upload_media_file(api_key, p, "video") for p in video_paths]
            body = _build_body(
                model, prompt, format, sample_rate, speech_rate, loudness_rate, pitch_rate,
                audio_urls, video_urls=video_urls, audio_mode=audio_mode, target_language=target_language,
            )
            used_model = body["model"]
            task_id, consumption_id = submit_edit_async(api_key, body, _TAG)
            url = poll_edit_task(
                api_key, task_id, used_model, _TAG,
                consumption_id=consumption_id,
            )
            out_fmt = body.get("output_format") or body.get("format") or "wav"
            ext = ".mp3" if out_fmt == "mp3" else ".wav"
            fname = filename or ""
            if fname and not fname.lower().endswith((".mp3", ".wav")):
                fname += ext
            path = download_audio(
                url, task_id, save_path, prefix="doubao", filename=fname or f"doubao_{task_id[:8]}{ext}",
            ) or ""
            audio = _load_audio(path)
            info = json.dumps({
                "status": "SUCCESS",
                "task_id": task_id,
                "model": used_model,
                "audio_url": url,
                "audio_path": path,
                "sv_style": body.get("sv_style"),
            }, ensure_ascii=False)
            return (audio, path, url, info)
        finally:
            synvow_auth.refresh_balance()


NODE_CLASS_MAPPINGS = {
    "SynVowDoubaoAudio": SynVowDoubaoAudio,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowDoubaoAudio": "SynVow Doubao 语音",
}
