"""
model display.
"""

MODEL_DISPLAY_NAMES = {
    # 文本 Gemini
    "gemini-3.1-pro-稳定": "GM3.1-pro-稳定",
    "gemini-3.5-flash-稳定": "GM3.5-flash-稳定",
    "gemini-3.5-flash-lite-稳定": "GM3.5-flash-lite-稳定",
    "gemini-3.6-flash-稳定": "GM3.6-flash-稳定",
    "gemini-3.7-flash-wd": "GM3.7-flash-稳定",
    "gemini-3.8-flash-wd": "GM3.8-flash-稳定",
    "gemini-4-hydrogen-wd": "GM4-hydrogen-稳定",
    "gemini-4-hydrogen-dj": "GM4-hydrogen-低价",
    "gemini-3.8-flash-dj": "GM3.8-flash-低价",
    "gemini-3.5-flash-dj": "GM-3.5-flash-低价",
    # 文本 Qwen
    "qwen3.6-flash-wd": "qwen3.6-flash-稳定",
    "qwen3.6-plus-wd": "qwen3.6-plus-稳定",
    "qwen3.7-plus-wd": "qwen3.7-plus-稳定",
    "qwen3.7-max-wd": "qwen3.7-max-稳定",
    "qwen3.8-flash-wd": "qwen3.8-flash-稳定",
    # 文本 GPT / PT
    "gpt-5.5-稳定": "PT5.5-稳定",
    "gpt-5.6-sol-稳定": "PT5.6-sol-稳定",
    "gpt-5.6-sol-qy": "PT5.6-sol-企业",
    # 图像 NanoBanana
    "nano-banana-3-wd": "全能N3-稳定",
    "nano-banana-3-dj": "全能N3-低价",
    "nano-banana-2-2605": "全能N2-低价",
    "nanobanana2.1-dj": "全能N2.1-低价",
    "nanobanana2.1-wd": "全能N2.1-稳定",
    "nanobanana2.1-gf": "全能N2.1-官方",
    "gemini-3.1-flash-image-preview-ch-t2i": "全能N2-超惠",
    "gemini-3.1-flash-image-preview-ch": "全能N2-超惠",
    "nano-banana-2-稳定": "全能N2-稳定",
    "nanobanana2-qy": "全能N2-企业",
    "nanobanana2.1-qy": "全能N2.1-企业",
    "nano-banana-2-官方": "全能N2-官方",
    "nano-banana-pro-2605": "全能Npro-低价",
    "nano-banana-pro-稳定": "全能Npro-稳定",
    "nano-banana-pro-官方": "全能Npro-官方",
    "nanobananapro-qy": "全能Npro-企业",
    "mai-image-2.6-wd": "MAI-image-2.6-稳定",
    "mai-image-2.6-flash-wd": "MAI-image-2.6-flash-稳定",
    "mai-image-2.7-wd": "MAI-image-2.7-稳定",
    "mai-image-2.7-flash-wd": "MAI-image-2.7-flash-稳定",
    # 图像 GPT-Image
    "gpt-image-2.6-wd": "PT2.6-稳定",
    "gpt-image-2.6-1k-qy": "PT2.6-1k-企业",
    "gpt-image-2.6-1k-dj": "PT2.6-1k-低价",
    "gpt-image-2.6-ch": "PT2.6-超惠",
    "gpt-image-2.5-wd": "PT2.5-稳定",
    "gpt-image-2.5-ch": "PT2.5-超惠",
    "gpt-image-2.5-qy": "PT2.5-企业",
    "gpt-image-2.5-1k-qy": "PT2.5-1k-企业",
    "gpt-image-2.5-gf": "PT2.5-官方",
    "gpt-image-2.5-2609": "PT2.5-2609",
    "gpt-image-2.5-1k-2609": "PT2.5-1k-2609",
    "gpt-image-2-1k-2605": "全能G2-1k-2605",
    "gpt-image-2-稳定": "全能G2-稳定",
    "gpt-image-2-ch": "全能G2-超惠",
    "gpt-image-2-官方": "全能G2-官方",
    "gpt-image-2-1k-qy": "全能G2-1k-企业",
    "gpt-image-2-4k-qy": "全能G2-4k-企业",
    # 图像 Grok
    "grok-image-1.5-稳定": "GK1.5-稳定",
    "grok-image-2.0-wd": "GK2.0-稳定",
    # 视频
    "sd2.6-ch": "sd2.6-特惠版",
    "sd2.6-flash-ch": "sd2.6-flash-特惠版",
    "doubao-seedance-2.5": "seedance-2.5",
    "sd2.5-dj": "sd2.5-特惠版",
    "sd2.0-dj": "sd2.0-特惠版",
    "MiniMax-H3": "MiniMax-H3-稳定",
    "veo3.1": "Veo 3.1",
    "grok-1.5-video": "GK视频",
    "omni-1.2-flash": "omni-1.2-flash",
    "muse-video-wd": "muse-video-稳定",
    "happywan-ch": "happywan-超惠",
    "happywan-Prime-ch": "happywan-Prime-超惠",
    "wan3.0-video-wd": "wan3.0-video-稳定",
    "wan3.0-video-qy": "wan3.0-video-企业",
    # 音频
    "suno6.1": "Suno 6.1",
    "suno6.1-fc": "Suno 6.1",
    "suno6.1-yc": "Suno 6.1",
    "suno6": "Suno 6",
    "suno6-fc": "Suno 6",
    "suno6-yc": "Suno 6",
    "doubao-seed-audio-1.0": "豆包语音1.0",
    "seed-audio-1-5": "seed-audio-1.5",
    "seedream-5-5": "即梦5.5-稳定",
    "即梦5.0-pro": "即梦5.0-pro-稳定",
    "seedream-5-0-flash": "即梦5.0-flash-稳定",
    "seedream-5-0-flash-qy": "即梦5.0-flash-企业",
}

_DISPLAY_TO_API = {}
for _model, _label in MODEL_DISPLAY_NAMES.items():
    _DISPLAY_TO_API.setdefault(_label, _model)


def display_name(model):
    return MODEL_DISPLAY_NAMES.get(model, model)


def combo_models(api_ids):
    return [display_name(m) for m in api_ids]


def resolve_model(name, default=""):
    name = name or default
    if name in MODEL_DISPLAY_NAMES:
        return name
    return _DISPLAY_TO_API.get(name, name)


def pick_model(name, allowed, default=""):
    model = resolve_model(name, default)
    if model in allowed:
        return model
    # 文生图和图生图可能共用显示名，优先匹配当前节点支持的模型。
    return next((key for key in allowed if display_name(key) == name), default)
