# -*- coding: utf-8 -*-
"""SynVow 即梦 图像生成"""
import random as _random
import time

import comfy.utils

from . import synvow_auth
from .model_display import combo_models, pick_model
from .media_common import (
    run_media_batch,
    check_interrupted,
    download_image_batch,
    is_changed_by_inputs as _is_changed,
    normalize_prompts as _normalize_prompts,
    poll_edit_task,
    stack_image_tensors,
    submit_edit_async,
    unpack_list_input as _unpack,
    upload_image as _upload_image,
)

_JIMENG_55 = "seedream-5-5"
_JIMENG_QY = "seedream-5-0-flash-qy"
_API_MODELS = [_JIMENG_55, "即梦5.0-pro", "seedream-5-0-flash", _JIMENG_QY]
_MODELS = combo_models(_API_MODELS)
_DEFAULT_MODEL = _JIMENG_55
_ASPECT_RATIOS = ["1:1", "4:3", "3:4", "16:9", "9:16", "3:2", "2:3", "2:1", "1:2", "21:9"]
_RESOLUTIONS = ["1K", "1.5K", "2K"]
_OUTPUT_FORMATS = ["png", "jpeg"]
_DEFAULT_RATIO = "1:1"
_DEFAULT_RESOLUTION = "1.5K"
_DEFAULT_FORMAT = "png"
_BACKGROUNDS = ["auto", "transparent", "opaque"]
_DEFAULT_BACKGROUND = "auto"
_MAX_IMAGES = 6
_TAG = "Jimeng"
_POLL_TIMEOUT = 900
_QY_SIZES = {
    "1K": {
        "1:1": "1024x1024", "4:3": "1152x864", "3:4": "864x1152", "16:9": "1312x736", "9:16": "736x1312",
        "3:2": "1248x832", "2:3": "832x1248", "2:1": "1440x720", "1:2": "720x1440", "21:9": "1568x672",
    },
    "1.5K": {
        "1:1": "1536x1536", "4:3": "1792x1344", "3:4": "1344x1792", "16:9": "2048x1152", "9:16": "1152x2048",
        "3:2": "1872x1248", "2:3": "1248x1872", "2:1": "2176x1088", "1:2": "1088x2176", "21:9": "2352x1008",
    },
    "2K": {
        "1:1": "2048x2048", "4:3": "2304x1728", "3:4": "1728x2304", "16:9": "2560x1440", "9:16": "1440x2560",
        "3:2": "2496x1664", "2:3": "1664x2496", "2:1": "2880x1440", "1:2": "1440x2880", "21:9": "3024x1296",
    },
}


def _normalize_resolution(resolution):
    return resolution if resolution in _RESOLUTIONS else _DEFAULT_RESOLUTION


def _normalize_format(fmt):
    return fmt if fmt in _OUTPUT_FORMATS else _DEFAULT_FORMAT


def _is_qy(model):
    return model == _JIMENG_QY


def _qy_size(resolution, aspect_ratio):
    row = _QY_SIZES[_normalize_resolution(resolution)]
    return row.get(aspect_ratio) or row[_DEFAULT_RATIO]


def _build_body(model, prompt, aspect_ratio, resolution, image_urls, output_format, background=None):
    model = pick_model(model, _API_MODELS, _DEFAULT_MODEL)
    ratio = aspect_ratio if aspect_ratio in _ASPECT_RATIOS else _DEFAULT_RATIO
    urls = [u for u in (image_urls or []) if u][:_MAX_IMAGES]
    res = _normalize_resolution(resolution)
    bg = (background if background in _BACKGROUNDS else _DEFAULT_BACKGROUND) if model == _JIMENG_55 else None
    qy = _is_qy(model)
    body = {
        "model": model,
        "prompt": prompt or "",
        "size": _qy_size(res, ratio) if qy else ratio,
        "output_format": _DEFAULT_FORMAT if bg == "transparent" else _normalize_format(output_format),
    }
    if not qy:
        body["resolution"] = res
    if bg:
        body["background"] = bg
    if urls:
        body["image" if qy else "image_urls"] = urls
    return body


def _upload_tensors(api_key, tensors):
    return [_upload_image(api_key, t) for t in (tensors or []) if t is not None][:_MAX_IMAGES]


def _run_tasks(tasks, model, aspect_ratio, resolution, output_format, api_key, background=None):
    total = len(tasks)
    pbar = comfy.utils.ProgressBar(total)
    submitted = []
    for i, (prompt, imgs) in enumerate(tasks):
        check_interrupted()
        try:
            urls = _upload_tensors(api_key, imgs)
            body = _build_body(model, prompt, aspect_ratio, resolution, urls, output_format, background)
            task_id, consumption_id = submit_edit_async(api_key, body, _TAG)
            submitted.append((task_id, consumption_id, body.get("model") or model))
            print(f"[{_TAG}] [{i + 1}/{total}] 提交成功 task_id=...{task_id[-8:]}")
        except Exception as e:
            print(f"[{_TAG}] [{i + 1}/{total}] 提交失败: {e}")
            submitted.append(None)
        if i < total - 1:
            time.sleep(1)

    def _poll_one(item):
        if item is None:
            pbar.update(1)
            return None
        task_id, consumption_id, used_model = item
        url = poll_edit_task(api_key, task_id, used_model, _TAG, consumption_id=consumption_id, timeout=_POLL_TIMEOUT, fail_soft=True)
        pbar.update(1)
        return url

    return run_media_batch(_poll_one, submitted)


def _pick_group_images(all_lists, index, model=None):
    imgs = []
    for lst in all_lists:
        if not lst:
            continue
        if len(lst) == 1:
            imgs.append(lst[0])
        elif index < len(lst):
            imgs.append(lst[index])
    return imgs[:_MAX_IMAGES] if model else imgs


def _lazy_inputs(model_type, background=None, **kwargs):
    model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_MODEL)
    if model == _JIMENG_55:
        if _unpack(background) is None:
            return ["background"]
        if _unpack(background) == "transparent":
            return []
    return ["output_format"] if "output_format" in kwargs and _unpack(kwargs["output_format"]) is None else []


class SynVowJimeng:
    FUNCTION = "generate"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    DESCRIPTION = "SynVow 即梦 文生图/图生图"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "output_format": (_OUTPUT_FORMATS, {"default": _DEFAULT_FORMAT, "lazy": True}),
                "background": (_BACKGROUNDS, {"lazy": True, "default": _DEFAULT_BACKGROUND}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "image1": ("IMAGE",), "image2": ("IMAGE",), "image3": ("IMAGE",),
                "image4": ("IMAGE",), "image5": ("IMAGE",), "image6": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def generate(self, model_type=None, aspect_ratio=None, resolution=None, output_format=None, background=None, seed=None,
                 prompt=None, image1=None, image2=None, image3=None, image4=None,
                 image5=None, image6=None):
        del seed
        model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_MODEL)
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        output_format = _unpack(output_format) or _DEFAULT_FORMAT
        background = _unpack(background) or _DEFAULT_BACKGROUND
        prompt = _unpack(prompt)
        imgs = [
            _unpack(t) for t in [image1, image2, image3, image4, image5, image6]
            if _unpack(t) is not None
        ]
        api_key = synvow_auth.read_api_key()
        p = str(prompt).strip() if prompt else ""
        image_urls = _run_tasks([(p, imgs)], model, aspect_ratio, resolution, output_format, api_key, background)
        ok = sum(1 for u in image_urls if u)
        status = (
            f"已完成 model={model} aspect_ratio={aspect_ratio} size={resolution}"
            if ok else f"[ERROR] 生成失败 model={model}"
        )
        out = stack_image_tensors(image_urls, tag=_TAG, preserve_alpha=model == _JIMENG_55 and background == "transparent")
        synvow_auth.refresh_balance()
        return (out, status)


class SynVowJimeng_TBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    OUTPUT_IS_LIST = (True, False)
    DESCRIPTION = "SynVow 即梦 提示词批量"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "output_format": (_OUTPUT_FORMATS, {"default": _DEFAULT_FORMAT, "lazy": True}),
                "background": (_BACKGROUNDS, {"lazy": True, "default": _DEFAULT_BACKGROUND}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "prompts_list": ("STRING", {"forceInput": True}),
                "image1": ("IMAGE",), "image2": ("IMAGE",), "image3": ("IMAGE",),
                "image4": ("IMAGE",), "image5": ("IMAGE",), "image6": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, model_type=None, aspect_ratio=None, resolution=None, output_format=None, background=None, seed=None,
                      prompts_list=None, image1=None, image2=None, image3=None, image4=None,
                      image5=None, image6=None):
        del seed
        model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_MODEL)
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        output_format = _unpack(output_format) or _DEFAULT_FORMAT
        background = _unpack(background) or _DEFAULT_BACKGROUND
        imgs = [
            _unpack(t) for t in [image1, image2, image3, image4, image5, image6]
            if _unpack(t) is not None
        ]
        api_key = synvow_auth.read_api_key()
        prompts = _normalize_prompts(prompts_list)
        tasks = [(p, imgs) for p in prompts]
        print(f"[{_TAG} TBatch] {len(tasks)} 条 prompt, model={model}")
        image_urls = _run_tasks(tasks, model, aspect_ratio, resolution, output_format, api_key, background)
        image_list, download_failed = download_image_batch(image_urls, tag=_TAG, preserve_alpha=model == _JIMENG_55 and background == "transparent")
        ok = sum(1 for u in image_urls if u) - download_failed
        status = (
            f"已完成 {ok}/{len(tasks)} model={model} aspect_ratio={aspect_ratio} size={resolution}"
            if ok else f"[ERROR] 所有任务失败 model={model} total={len(tasks)}"
        )
        synvow_auth.refresh_balance()
        if download_failed:
            status += f" 下载失败 {download_failed} 张"
        return (image_list, status)


class SynVowJimeng_IBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    OUTPUT_IS_LIST = (True, False)
    DESCRIPTION = "SynVow 即梦 图像批量"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images_list1": ("IMAGE",),
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "output_format": (_OUTPUT_FORMATS, {"default": _DEFAULT_FORMAT, "lazy": True}),
                "background": (_BACKGROUNDS, {"lazy": True, "default": _DEFAULT_BACKGROUND}),
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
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

    def process_batch(self, images_list1, model_type=None, aspect_ratio=None, resolution=None,
                      output_format=None, background=None, prompt=None, seed=None,
                      images_list2=None, images_list3=None, images_list4=None, images_list5=None):
        del seed
        model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_MODEL)
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        output_format = _unpack(output_format) or _DEFAULT_FORMAT
        background = _unpack(background) or _DEFAULT_BACKGROUND
        prompt = _unpack(prompt)
        api_key = synvow_auth.read_api_key()
        all_lists = [
            images_list1,
            images_list2 if images_list2 is not None else [],
            images_list3 if images_list3 is not None else [],
            images_list4 if images_list4 is not None else [],
            images_list5 if images_list5 is not None else [],
        ]
        batch_size = max(len(lst) for lst in all_lists)
        p = str(prompt).strip() if prompt else ""
        tasks = [(p, _pick_group_images(all_lists, i, model)) for i in range(batch_size)]
        print(f"[{_TAG} IBatch] {batch_size} 组图, model={model}")
        image_urls = _run_tasks(tasks, model, aspect_ratio, resolution, output_format, api_key, background)
        image_list, download_failed = download_image_batch(image_urls, tag=_TAG, preserve_alpha=model == _JIMENG_55 and background == "transparent")
        ok = sum(1 for u in image_urls if u) - download_failed
        status = (
            f"已完成 {ok}/{batch_size} model={model} aspect_ratio={aspect_ratio} size={resolution}"
            if ok else f"[ERROR] 所有任务失败 model={model} total={batch_size}"
        )
        synvow_auth.refresh_balance()
        if download_failed:
            status += f" 下载失败 {download_failed} 张"
        return (image_list, status)


class SynVowJimeng_TIBatch:
    FUNCTION = "process_batch"
    CATEGORY = "💫SynVow_api/api/图像"
    INPUT_IS_LIST = True
    check_lazy_status = staticmethod(_lazy_inputs)
    OUTPUT_IS_LIST = (True, False)
    DESCRIPTION = "SynVow 即梦 双批量"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images_list1": ("IMAGE",),
                "model_type": (_MODELS, {"default": _MODELS[0]}),
                "aspect_ratio": (_ASPECT_RATIOS, {"default": _DEFAULT_RATIO}),
                "resolution": (_RESOLUTIONS, {"default": _DEFAULT_RESOLUTION}),
                "output_format": (_OUTPUT_FORMATS, {"default": _DEFAULT_FORMAT, "lazy": True}),
                "background": (_BACKGROUNDS, {"lazy": True, "default": _DEFAULT_BACKGROUND}),
                "prompt_order": (["sequential", "reverse", "random"], {"default": "sequential"}),
                "seed": ("INT", {"default": 0, "min": 0, "max": 2147483647}),
            },
            "optional": {
                "images_list2": ("IMAGE",),
                "images_list3": ("IMAGE",),
                "images_list4": ("IMAGE",),
                "images_list5": ("IMAGE",),
                "prompts_list": ("STRING", {"forceInput": True}),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "status")
    IS_CHANGED = staticmethod(_is_changed)

    def process_batch(self, images_list1, model_type=None, aspect_ratio=None, resolution=None,
                      output_format=None, background=None, prompt_order=None, seed=None,
                      prompts_list=None, images_list2=None, images_list3=None,
                      images_list4=None, images_list5=None):
        del seed
        model = pick_model(_unpack(model_type), _API_MODELS, _DEFAULT_MODEL)
        aspect_ratio = _unpack(aspect_ratio) or _DEFAULT_RATIO
        resolution = _unpack(resolution) or _DEFAULT_RESOLUTION
        output_format = _unpack(output_format) or _DEFAULT_FORMAT
        background = _unpack(background) or _DEFAULT_BACKGROUND
        prompt_order = _unpack(prompt_order) or "sequential"
        api_key = synvow_auth.read_api_key()
        all_lists = [
            images_list1,
            images_list2 if images_list2 is not None else [],
            images_list3 if images_list3 is not None else [],
            images_list4 if images_list4 is not None else [],
            images_list5 if images_list5 is not None else [],
        ]
        batch_size = max(len(lst) for lst in all_lists)
        prompts = _normalize_prompts(prompts_list)
        if prompt_order == "reverse":
            prompts = prompts[::-1]
        count = len(prompts)
        assigned = [
            _random.choice(prompts) if prompt_order == "random" else prompts[i % count]
            for i in range(batch_size)
        ]
        print(f"[{_TAG} TIBatch] {batch_size} 组图, {count} 条 prompt, order={prompt_order}, model={model}")
        tasks = [(assigned[i], _pick_group_images(all_lists, i, model)) for i in range(batch_size)]
        image_urls = _run_tasks(tasks, model, aspect_ratio, resolution, output_format, api_key, background)
        image_list, download_failed = download_image_batch(image_urls, tag=_TAG, preserve_alpha=model == _JIMENG_55 and background == "transparent")
        ok = sum(1 for u in image_urls if u) - download_failed
        status = (
            f"已完成 {ok}/{batch_size} model={model} aspect_ratio={aspect_ratio} size={resolution}"
            if ok else f"[ERROR] 所有任务失败 model={model} total={batch_size}"
        )
        synvow_auth.refresh_balance()
        if download_failed:
            status += f" 下载失败 {download_failed} 张"
        return (image_list, status)


NODE_CLASS_MAPPINGS = {
    "SynVowJimeng": SynVowJimeng,
    "SynVowJimeng_TBatch": SynVowJimeng_TBatch,
    "SynVowJimeng_IBatch": SynVowJimeng_IBatch,
    "SynVowJimeng_TIBatch": SynVowJimeng_TIBatch,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "SynVowJimeng": "SynVow 即梦",
    "SynVowJimeng_TBatch": "SynVow 即梦 (T_batch)",
    "SynVowJimeng_IBatch": "SynVow 即梦 (I_batch)",
    "SynVowJimeng_TIBatch": "SynVow 即梦 (T_I_batch)",
}
