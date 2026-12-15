"""NanoBanana SynVow 图像生成 / 批量生成"""

import random as _random
import time

import comfy.utils

from . import synvow_auth
from .media_common import (
    run_media_batch,
    check_interrupted,
    download_image_batch,
    image_batch_status,
    extract_result_urls,
    is_changed_by_inputs as _is_changed,
    poll_edit_task,
    stack_image_tensors,
    submit_edit_async,
    unpack_list_input as _unpack,
    upload_image as _upload_image,
)

from .gpt_image_2_synvow import _RATIO_MAPS
from .model_display import combo_models, display_name, pick_model

_N3_MODEL = "nano-banana-3-wd"
_N3_LOW_COST_MODEL = "nano-banana-3-dj"
_CH_MODEL = "gemini-3.1-flash-image-preview-ch"
_CH_T2I = "gemini-3.1-flash-image-preview-ch-t2i"
_API_MODELS = [
    _N3_MODEL,
    _N3_LOW_COST_MODEL,
    "nanobanana2.1-dj",
    "nanobanana2.1-wd",
    "nanobanana2.1-qy",
    "nanobanana2.1-gf",
    _CH_MODEL,
    "nano-banana-2-2605",
    "nano-banana-2-稳定",
    "nanobanana2-qy",
    "nano-banana-2-官方",
    "nano-banana-pro-2605",
    "nano-banana-pro-稳定",
    "nanobananapro-qy",
    "nano-banana-pro-官方",
]
_MODEL_OPTIONS = combo_models(_API_MODELS)
_DEFAULT_NANO_BANANA_MODEL = _N3_MODEL
_DEFAULT_NANO_BANANA_COMBO = display_name(_DEFAULT_NANO_BANANA_MODEL)

_N2_ULTRA = ("1:4", "4:1", "1:8", "8:1")
_N2_ASPECTS = [
    "auto", "1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "5:4", "4:5", "21:9",
    *_N2_ULTRA,
]
_NPRO_ASPECTS = [
    "auto", "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9",
]
_ASPECT_RATIOS = _N2_ASPECTS
_IMAGE_SIZES = ["1K", "2K", "4K", "8K"]
_BACKGROUNDS = ["auto", "transparent", "opaque"]
_GENERATION_MODES = ["生成", "放大"]


def _is_ch(model):
    return model in (_CH_MODEL, _CH_T2I)


def _is_n3(model):
    return model == _N3_MODEL


def _is_upscale(model, mode):
    return _is_n3(model) and mode == "放大"


def _normalize_mode(raw):
    return "放大" if raw == "放大" else "生成"


def _normalize_background(raw):
    return raw if raw in _BACKGROUNDS else "auto"


def _normalize_image_size(model, raw):
    allowed = _IMAGE_SIZES if _is_n3(model) else _IMAGE_SIZES[:3]
    return raw if raw in allowed else "2K"


def _aspects_of(model):
    m = str(model or "")
    if _is_ch(m):
        allowed = _RATIO_MAPS["2K"]
        return [r for r in _N2_ASPECTS if r in allowed]
    if "pro" in m.lower() and "preview" not in m.lower():
        return _NPRO_ASPECTS
    return _N2_ASPECTS


def _resolve_aspect(model, aspect_ratio):
    aspect_ratio = aspect_ratio or "1:1"
    if aspect_ratio == "auto":
        return "auto"
    allowed = _aspects_of(model)
    return aspect_ratio if aspect_ratio in allowed else "1:1"


_MODERN_MODELS = {
    _N3_MODEL,
    "nanobanana2.1-wd", "nanobanana2.1-gf",
    "nano-banana-2-稳定", "nano-banana-2-官方",
    "nano-banana-pro-稳定", "nano-banana-pro-官方",
}
_QY_MODELS = {"nanobanana2.1-qy", "nanobanana2-qy", "nanobananapro-qy"}


def _build_payload(model, prompt, aspect_ratio, image_size, is_img2img, img_tensors,
                   api_key=None, background="auto", generation_mode="生成"):
    image_urls = []
    if img_tensors and api_key and (is_img2img or _is_upscale(model, generation_mode)):
        image_urls = [_upload_image(api_key, t) for t in img_tensors]

    if _is_upscale(model, generation_mode):
        if not image_urls:
            raise ValueError("全能N3 放大至少需要一张图")
        return {
            "model": model,
            "generation_type": "upscale",
            "image_urls": image_urls,
            "resolution": _normalize_image_size(model, image_size),
        }

    if model in _QY_MODELS:
        parts = [{"text": prompt or ""}]
        for url in image_urls:
            parts.append({"fileData": {"fileUri": url}})
        image_config = {}
        if aspect_ratio and aspect_ratio != "auto":
            image_config["aspectRatio"] = aspect_ratio
        if image_size:
            image_config["imageSize"] = image_size
        generation_config = {"responseModalities": ["IMAGE"]}
        if image_config:
            generation_config["imageConfig"] = image_config
        return {
            "model": model,
            "response_format": "url",
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": generation_config,
        }

    if _is_ch(model):
        size_map = _RATIO_MAPS.get(image_size) or _RATIO_MAPS["2K"]
        payload = {
            "model": _CH_MODEL if image_urls else _CH_T2I,
            "prompt": prompt,
            "size": size_map.get(aspect_ratio) or size_map["1:1"],
            "quality": "auto",
            "async": True,
            "response_format": "url",
        }
        if image_urls:
            payload["images"] = [{"image_url": url} for url in image_urls]
        return payload

    if model in _MODERN_MODELS:
        payload = {"model": model, "prompt": prompt}
        if aspect_ratio and aspect_ratio != "auto":
            payload["size"] = aspect_ratio
        if image_size:
            payload["resolution"] = image_size
        if _is_n3(model):
            payload["background"] = _normalize_background(background)
        if image_urls:
            payload["image_urls"] = image_urls
        return payload

    payload = {"model": model, "prompt": prompt, "replyType": "async"}
    if aspect_ratio and aspect_ratio != "auto":
        payload["aspectRatio"] = aspect_ratio
    if image_size:
        payload["imageSize"] = image_size
    if image_urls or model == _N3_LOW_COST_MODEL:
        payload["images"] = image_urls
    return payload


def _poll_urls(api_key, task_id, model, consumption_id=""):
    return poll_edit_task(
        api_key, task_id, model, "NanoBanana",
        consumption_id=consumption_id or "", fail_soft=True, pick_url=extract_result_urls,
    ) or []


def _run_tasks(tasks, model, aspect_ratio, image_size, is_img2img, api_key,
               background="auto", generation_mode="生成"):
    total = len(tasks)
    pbar = comfy.utils.ProgressBar(total)

    submitted = []
    for i, (p, imgs) in enumerate(tasks):
        check_interrupted()
        try:
            payload = _build_payload(
                model, p, aspect_ratio, image_size, is_img2img, imgs,
                api_key=api_key, background=background, generation_mode=generation_mode,
            )
            task_id, consumption_id = submit_edit_async(api_key, payload, "NanoBanana")
            submitted.append((task_id, consumption_id, payload.get("model") or model))
            print(f"[NanoBanana] [{i+1}/{total}] 提交成功 task_id=...{task_id[-8:]}")
        except Exception as e:
            print(f"[NanoBanana] [{i+1}/{total}] 提交失败: {e}")
            submitted.append(None)
        if i < total - 1:
            time.sleep(1)

    def _poll_one(item):
        if item is None:
            pbar.update(1)
            return None
        task_id, consumption_id, request_model = item
        urls = _poll_urls(api_key, task_id, request_model, consumption_id)
        pbar.update(1)
        return urls

    poll_results = run_media_batch(_poll_one, submitted)

    image_urls = []
    for i, urls in enumerate(poll_results):
        if urls:
            image_urls.extend(urls)
        else:
            print(f"[NanoBanana] task[{i}] 失败，黑图占位")
            image_urls.append(None)
    return image_urls


def _common_required():
    return {
        "model_type": (_MODEL_OPTIONS, {"default": _DEFAULT_NANO_BANANA_COMBO}),
        "generation_mode": (_GENERATION_MODES, {"lazy": True, "default": "生成"}),
        "aspect_ratio": (_ASPECT_RATIOS, {"lazy": True, "default": "1:1"}),
        "image_size": (_IMAGE_SIZES, {"default": "2K"}),
        "background": (_BACKGROUNDS, {"lazy": True, "default": "auto"}),
        "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
    }


def _lazy_inputs(model_type=None, **inputs):
    model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_NANO_BANANA_MODEL)
    mode = _unpack(inputs.get("generation_mode"))
    if _is_n3(model) and "generation_mode" in inputs and mode is None:
        return ["generation_mode"]
    if _is_upscale(model, mode):
        return []
    active = ["aspect_ratio", "prompt", "prompts_list", "prompt_order"]
    if _is_n3(model):
        active.append("background")
    return [key for key in active if key in inputs and _unpack(inputs[key]) is None]


def _normalize_run_params(model_type, aspect_ratio, image_size, background, generation_mode):
    model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_NANO_BANANA_MODEL)
    mode = _normalize_mode(_unpack(generation_mode))
    if not _is_n3(model):
        mode = "生成"
    size = _normalize_image_size(model, _unpack(image_size) or "2K")
    bg = _normalize_background(_unpack(background)) if _is_n3(model) and mode == "生成" else "auto"
    aspect = _unpack(aspect_ratio) or "1:1"
    return model, mode, aspect, size, bg


def _batch_image_lists(images_list1, images_list2=None, images_list3=None, images_list4=None, images_list5=None):
    return [
        images_list1,
        images_list2 if images_list2 is not None else [],
        images_list3 if images_list3 is not None else [],
        images_list4 if images_list4 is not None else [],
        images_list5 if images_list5 is not None else [],
    ]


def _batch_imgs_at(all_lists, i):
    imgs = []
    for lst in all_lists:
        if not lst:
            continue
        if len(lst) == 1:
            imgs.append(lst[0])
        elif i < len(lst):
            imgs.append(lst[i])
    return imgs


class SynVowNanoBanana:
    FUNCTION = "generate"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": _common_required(),
            "optional": {
                "prompt": ("STRING", {"lazy": True, "multiline": True, "default": ""}),
                "image1": ("IMAGE",), "image2": ("IMAGE",), "image3": ("IMAGE",),
                "image4": ("IMAGE",), "image5": ("IMAGE",), "image6": ("IMAGE",),
                "image7": ("IMAGE",), "image8": ("IMAGE",), "image9": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def generate(self, model_type=None, generation_mode=None, aspect_ratio=None, image_size=None,
                 background=None, seed=None, prompt=None,
                 image1=None, image2=None, image3=None, image4=None,
                 image5=None, image6=None, image7=None, image8=None, image9=None):
        del seed
        model, mode, aspect_ratio, image_size, background = _normalize_run_params(
            model_type, aspect_ratio, image_size, background, generation_mode,
        )
        prompt = _unpack(prompt)
        imgs = [t for t in [
            _unpack(image1), _unpack(image2), _unpack(image3), _unpack(image4), _unpack(image5),
            _unpack(image6), _unpack(image7), _unpack(image8), _unpack(image9),
        ] if t is not None]
        aspect_ratio = _resolve_aspect(model, aspect_ratio)
        if mode == "放大" and not imgs:
            raise ValueError("全能N3 放大至少需要一张图")
        is_img2img = len(imgs) > 0
        p = "" if mode == "放大" else (str(prompt).strip() if prompt else "")
        api_key = synvow_auth.read_api_key()
        image_urls = _run_tasks(
            [(p, imgs)], model, aspect_ratio, image_size, is_img2img, api_key,
            background=background, generation_mode=mode,
        )
        successful = sum(1 for u in image_urls if u)
        if successful:
            status_str = f"已完成 model={model} mode={mode} aspectRatio={aspect_ratio} size={image_size}"
        else:
            status_str = f"[ERROR] 生成失败 model={model} mode={mode}"
        out_tensor = stack_image_tensors(image_urls, tag="NanoBanana", preserve_alpha=_is_n3(model) and mode == "生成" and background == "transparent")
        synvow_auth.refresh_balance()
        return (out_tensor, status_str)


class SynVowNanoBanana_TBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    OUTPUT_IS_LIST = (True, False)

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": _common_required(),
            "optional": {
                "prompts_list": ("STRING", {"lazy": True, "forceInput": True}),
                "image1": ("IMAGE",), "image2": ("IMAGE",), "image3": ("IMAGE",),
                "image4": ("IMAGE",), "image5": ("IMAGE",), "image6": ("IMAGE",),
                "image7": ("IMAGE",), "image8": ("IMAGE",), "image9": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, model_type=None, generation_mode=None, aspect_ratio=None, image_size=None,
                      background=None, seed=None, prompts_list=None,
                      image1=None, image2=None, image3=None, image4=None,
                      image5=None, image6=None, image7=None, image8=None, image9=None):
        del seed
        model, mode, aspect_ratio, image_size, background = _normalize_run_params(
            model_type, aspect_ratio, image_size, background, generation_mode,
        )
        imgs = [t for t in [
            _unpack(image1), _unpack(image2), _unpack(image3), _unpack(image4), _unpack(image5),
            _unpack(image6), _unpack(image7), _unpack(image8), _unpack(image9),
        ] if t is not None]
        aspect_ratio = _resolve_aspect(model, aspect_ratio)
        if mode == "放大":
            if not imgs:
                raise ValueError("全能N3 放大至少需要一张图")
            tasks = [("", imgs)]
        else:
            prompts = prompts_list if isinstance(prompts_list, list) else ([prompts_list] if prompts_list else [""])
            prompts = [p for p in prompts if p is not None]
            tasks = [(p, imgs) for p in prompts]
        api_key = synvow_auth.read_api_key()
        print(f"[NanoBanana TBatch] {len(tasks)} 条, model={model}, mode={mode}")
        image_urls = _run_tasks(
            tasks, model, aspect_ratio, image_size, len(imgs) > 0, api_key,
            background=background, generation_mode=mode,
        )
        image_list, download_failed = download_image_batch(image_urls, tag="NanoBanana", preserve_alpha=_is_n3(model) and mode == "生成" and background == "transparent")
        status_str = image_batch_status(image_urls, len(tasks), download_failed)
        status_str += f" model={model} mode={mode} aspectRatio={aspect_ratio} size={image_size}"
        synvow_auth.refresh_balance()
        return (image_list, status_str)


class SynVowNanoBanana_IBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    OUTPUT_IS_LIST = (True, False)

    @classmethod
    def INPUT_TYPES(cls):
        req = {"images_list1": ("IMAGE",)}
        req.update(_common_required())
        req["prompt"] = ("STRING", {"lazy": True, "multiline": True, "default": ""})
        return {
            "required": req,
            "optional": {
                "images_list2": ("IMAGE",),
                "images_list3": ("IMAGE",),
                "images_list4": ("IMAGE",),
                "images_list5": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, images_list1, model_type=None, generation_mode=None, aspect_ratio=None,
                      image_size=None, background=None, prompt=None, seed=None,
                      images_list2=None, images_list3=None, images_list4=None, images_list5=None):
        del seed
        model, mode, aspect_ratio, image_size, background = _normalize_run_params(
            model_type, aspect_ratio, image_size, background, generation_mode,
        )
        prompt = _unpack(prompt)
        p = "" if mode == "放大" else (str(prompt).strip() if prompt else "")
        all_lists = _batch_image_lists(images_list1, images_list2, images_list3, images_list4, images_list5)
        batch_size = max(len(lst) for lst in all_lists)
        aspect_ratio = _resolve_aspect(model, aspect_ratio)
        tasks = []
        for i in range(batch_size):
            imgs = _batch_imgs_at(all_lists, i)
            if mode == "放大" and not imgs:
                raise ValueError("全能N3 放大至少需要一张图")
            tasks.append((p, imgs))
        api_key = synvow_auth.read_api_key()
        print(f"[NanoBanana IBatch] {batch_size} 组图, model={model}, mode={mode}")
        image_urls = _run_tasks(
            tasks, model, aspect_ratio, image_size, True, api_key,
            background=background, generation_mode=mode,
        )
        image_list, download_failed = download_image_batch(image_urls, tag="NanoBanana", preserve_alpha=_is_n3(model) and mode == "生成" and background == "transparent")
        status_str = image_batch_status(image_urls, batch_size, download_failed)
        status_str += f" model={model} mode={mode} aspectRatio={aspect_ratio} size={image_size}"
        synvow_auth.refresh_balance()
        return (image_list, status_str)


class SynVowNanoBanana_TIBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    OUTPUT_IS_LIST = (True, False)

    @classmethod
    def INPUT_TYPES(cls):
        req = {"images_list1": ("IMAGE",)}
        req.update(_common_required())
        req["prompt_order"] = (["sequential", "reverse", "random"], {"lazy": True, "default": "sequential"})
        return {
            "required": req,
            "optional": {
                "images_list2": ("IMAGE",),
                "images_list3": ("IMAGE",),
                "images_list4": ("IMAGE",),
                "images_list5": ("IMAGE",),
                "prompts_list": ("STRING", {"lazy": True, "forceInput": True}),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, images_list1, model_type=None, generation_mode=None, aspect_ratio=None,
                      image_size=None, background=None, prompt_order=None, seed=None,
                      prompts_list=None, images_list2=None, images_list3=None,
                      images_list4=None, images_list5=None):
        del seed
        model, mode, aspect_ratio, image_size, background = _normalize_run_params(
            model_type, aspect_ratio, image_size, background, generation_mode,
        )
        if mode == "放大":
            prompt_order, prompts_list = None, None
        prompt_order = _unpack(prompt_order) or "sequential"
        all_lists = _batch_image_lists(images_list1, images_list2, images_list3, images_list4, images_list5)
        batch_size = max(len(lst) for lst in all_lists)
        aspect_ratio = _resolve_aspect(model, aspect_ratio)
        prompts = [p for p in (prompts_list if isinstance(prompts_list, list) else ([prompts_list] if prompts_list else [])) if p is not None]
        if not prompts:
            prompts = [""]
        if prompt_order == "reverse":
            prompts = prompts[::-1]
        prompts_count = len(prompts)
        assigned_prompts = [
            _random.choice(prompts) if prompt_order == "random" else prompts[i % prompts_count]
            for i in range(batch_size)
        ]
        tasks = []
        for i in range(batch_size):
            imgs = _batch_imgs_at(all_lists, i)
            if mode == "放大" and not imgs:
                raise ValueError("全能N3 放大至少需要一张图")
            tasks.append(("" if mode == "放大" else assigned_prompts[i], imgs))
        api_key = synvow_auth.read_api_key()
        print(f"[NanoBanana TIBatch] {batch_size} 组图, mode={mode}, model={model}")
        image_urls = _run_tasks(
            tasks, model, aspect_ratio, image_size, True, api_key,
            background=background, generation_mode=mode,
        )
        image_list, download_failed = download_image_batch(image_urls, tag="NanoBanana", preserve_alpha=_is_n3(model) and mode == "生成" and background == "transparent")
        status_str = image_batch_status(image_urls, batch_size, download_failed)
        status_str += f" model={model} mode={mode} aspectRatio={aspect_ratio} size={image_size}"
        synvow_auth.refresh_balance()
        return (image_list, status_str)


NODE_CLASS_MAPPINGS = {
    "SynVowNanoBanana": SynVowNanoBanana,
    "SynVowNanoBanana_TBatch": SynVowNanoBanana_TBatch,
    "SynVowNanoBanana_IBatch": SynVowNanoBanana_IBatch,
    "SynVowNanoBanana_TIBatch": SynVowNanoBanana_TIBatch,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowNanoBanana": "SynVow NanoBanana",
    "SynVowNanoBanana_TBatch": "SynVow NanoBanana (T_batch)",
    "SynVowNanoBanana_IBatch": "SynVow NanoBanana (I_batch)",
    "SynVowNanoBanana_TIBatch": "SynVow NanoBanana (T_I_batch)",
}
