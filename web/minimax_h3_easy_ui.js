import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const NODE_CLASS = "MiniMaxH3Easy";
const IMAGE_CLASS = "MiniMaxH3EasyImage";
const IMAGE_LOADER_CLASS = "MiniMaxH3EasyImageLoader";
const IMAGE_ADAPTER_CLASS = "MiniMaxH3EasyImageModelAdapter";
const IMAGE_OUTPUT_CLASS = "MiniMaxH3EasyImageOutput";
const IMAGE_MAX_REFERENCES = 16;
const CONTEXT_SEGMENTS_CLASS = "MiniMaxH3EasyContextSegments";
const SELECTED_VIDEO_CONTEXT_CLASS = "MiniMaxH3EasySelectedVideoContext";
const LOADER_CLASS = "MiniMaxH3EasyLoader";
const ADAPTER_CLASS = "MiniMaxH3EasyModelAdapter";
const MEDIA_LOADER_CLASS = "MiniMaxH3EasyMediaLoader";
const MEDIA_LOADER_ADVANCED_CLASS = "MiniMaxH3EasyMediaLoaderAdvanced";
// The advanced loader mirrors the main node's 45 transport sockets. Wired
// media is converted into a virtual link and re-issued as media_N in the
// submitted prompt, so this ceiling is a transport limit, not a UI one.
const MEDIA_LOADER_ADVANCED_MAX_LINKS = 45;
// Single source of truth for the mixed file/wired per-type order. Entries are
// {k:"f",n:filename,off?} or {k:"w",id,slot,off?}; media_state and
// minimax_h3_virtual_media_links are derived from it, never edited directly.
const MEDIA_LOADER_ORDER_PROP = "minimax_h3_media_loader_order";
const MEDIA_BRIDGE_CLASS = "MiniMaxH3EasyMediaBridge";
const MEDIA_SPLITTER_CLASS = "MiniMaxH3EasyMediaSplitter";
const SEGMENT_RENDER_CLASS = "MiniMaxH3EasySegmentRender";
const SEGMENT_REFINE_CLASS = "MiniMaxH3EasySegmentRefine";
const SEGMENT_REFINE_2D_CLASS = "MiniMaxH3EasySegmentRefine2D";
const SEGMENT_SAMPLE_SETUP_CLASS = "MiniMaxH3EasySegmentSampleSetup";
const SEGMENT_STEP_CLASS = "MiniMaxH3EasySegmentStep";
const SEGMENT_COLLECT_CLASS = "MiniMaxH3EasySegmentCollect";
const SEGMENT_DECODE_CLASS = "MiniMaxH3EasySegmentDecode";
const OUTPUT_CLASS = "MiniMaxH3EasyOutput";
const EASY_SAMPLER_CLASS = "MiniMaxH3EasySampler";
const SELFLIFT_STRATEGY_CLASS = "MiniMaxH3EasySelfLiftStrategy";
const LINKS_PROP = "minimax_h3_virtual_media_links";
const PROMPT_DOC_PROP = "minimax_h3_prompt_reference_doc";
const PROMPT_VIEW_PROP = "minimax_h3_prompt_view_mode";
const PROMPT_AUTO_MARKER_PROP = "minimax_h3_auto_prompt_marker";
const PROMPT_SLOTS_PROP = "minimax_h3_prompt_slots";
const PROMPT_ACTIVE_SLOT_PROP = "minimax_h3_prompt_active_slot";
const PROMPT_SOURCE_PROP = "minimax_h3_prompt_active_source";
const PROMPT_OPTIMIZED_DOC_PROP = "minimax_h3_prompt_optimized_doc";
const PROMPT_SOURCE_ORIGINAL = "original";
const PROMPT_SOURCE_OPTIMIZED = "optimized";
const MAX_PROMPT_SLOTS = 20;
const PROMPT_OPTIMIZER_SETTINGS_ENDPOINT = "/minimax_h3_easy/prompt_optimizer_settings";
const PROMPT_OPTIMIZER_SETTINGS_DEFAULTS = Object.freeze({
    api_format: "openai",
    api_url: "",
    api_key: "",
    model: "",
    language: "en",
    read_media: false,
    optimize_on_run: false,
    unload_ollama_after_optimize: true,
});
let promptOptimizerSettingsCache = { ...PROMPT_OPTIMIZER_SETTINGS_DEFAULTS };
let promptOptimizerSettingsLoaded = false;
let promptOptimizerSettingsPromise = null;
let promptOptimizerSettingsModal = null;
// 参考媒体接在处理节点后面时，优化器拿不到文件名。复用链上输出节点
// （预览/保存）落盘的那张图作为视觉证据，不再要求参考输入直连加载器。
const PREVIEW_OUTPUT_CLASSES = new Set([
    "PreviewImage",
    "SaveImage",
    "PreviewAny",
    "SaveAnimatedWEBP",
    "SaveAnimatedPNG",
    "SaveVideo",
    "SaveWEBM",
    "VHS_VideoCombine",
    "SaveAudio",
    "PreviewAudio",
]);
const PREVIEW_MEDIA_EXTENSIONS = Object.freeze({
    image: /\.(png|jpe?g|webp|gif|bmp)$/i,
    video: /\.(mp4|webm|mov|mkv|avi|m4v)$/i,
    audio: /\.(mp3|wav|flac|ogg|m4a|aac)$/i,
});
const PREVIEW_CAPTURE_TIMEOUT_MS = 12000;
const PREVIEW_CAPTURE_POLL_MS = 300;
const PREVIEW_CAPTURE_MAX_UPSTREAM = 60;
const PREVIEW_FINGERPRINT_SKIP = new Set([
    "prompt",
    "media_state",
    "prompt_optimizer_resources",
    "prompt_optimizer_marker",
    "prompt_optimizer_settings",
    "prompt_optimizer_scene_guide",
]);
const RUNTIME_REF_PREFIX = "__MINIMAX_H3_REF_";
const UNRESOLVED_REF_PREFIX = "__MINIMAX_H3_UNRESOLVED_REF_";
const DIALOGUE_CLASS = "h3-dialogue-block";
const PROMPT_VIEW_STRUCTURED = "structured";
const PROMPT_VIEW_RAW = "raw";
const PROMPT_GUIDES = [
    { value: "none", zh: "\u901a\u7528", en: "General only", languages: ["en", "zh"] },
    { value: "3d_animation_short", zh: "3D \u52a8\u753b\u77ed\u7247", en: "3D Animation Short", languages: ["en"] },
    { value: "brand_promo", zh: "\u54c1\u724c\u5ba3\u4f20\u7247", en: "Brand Promo Video", languages: ["en"] },
    { value: "coop_game_intro", zh: "\u5408\u4f5c\u6e38\u620f\u5f00\u573a", en: "Co-op Game Intro", languages: ["en"] },
    { value: "handdrawn_live", zh: "\u624b\u7ed8\u5b9e\u62cd\u878d\u5408", en: "Hand-drawn Live-action", languages: ["en"] },
    { value: "minimalist_product_ad", zh: "\u6781\u7b80\u4ea7\u54c1\u5e7f\u544a", en: "Minimalist Product Ad", languages: ["en"] },
    { value: "music_video_subtitle", zh: "\u97f3\u4e50\u89c6\u9891\u5b57\u5e55", en: "Music Video Subtitle", languages: ["en"] },
    { value: "paper_collage", zh: "\u7eb8\u5f20\u62fc\u8d34\u89e3\u8bf4", en: "Paper Collage Explainer", languages: ["en"] },
    { value: "papercraft_stop_motion", zh: "\u7eb8\u827a\u5b9a\u683c\u89e3\u8bf4", en: "Papercraft Stop-motion", languages: ["en"] },
    { value: "zh_dialogue", zh: "\u6587\u620f", en: "Dialogue and Performance", languages: ["zh"] },
    { value: "zh_action", zh: "\u52a8\u4f5c", en: "Action", languages: ["zh"] },
    { value: "zh_advertisement", zh: "\u5e7f\u544a", en: "Advertisement", languages: ["zh"] },
];
const MODE_IMAGE = "image";
const MODE_REFERENCE = "reference";
const MODE_DIGITAL_HUMAN = "digital_human";
const MODE_SEGMENTS = "context_segments";
const CONTEXT_AUDIO_GENERATED = "generated";
const CONTINUITY_GUIDE = "guide";
const CONTINUITY_LATENT = "latent_guide";
const CONTINUITY_SOFT_AV = "soft_av";
const CONTINUITY_HARD_AV = "hard_av";
const SELECTED_VIDEO_SEGMENT_WHOLE = "whole_video";
const SELECTED_VIDEO_SEGMENT_TIME_CUTS = "time_cuts";
const SELECTED_VIDEO_SEGMENT_FRAME_CUTS = "frame_cuts";
const GUIDE_CONTEXT_FRAME_GRID = Object.freeze([5, 22, 39, 56, 73]);
const AV_CONTEXT_FRAME_GRID = Object.freeze([39, 90, 141]);
const AV_CONTINUITY_MODES = new Set([CONTINUITY_SOFT_AV, CONTINUITY_HARD_AV]);
const KEYFRAME_FIRST = "first";
const RESOLUTION_CUSTOM = "custom";
const REF_IMAGE_MATCH = "match";
const REF_IMAGE_1K = "1k";
const REF_IMAGE_15K = "1.5k";
const REF_IMAGE_2K = "2k";
const REF_IMAGE_ORIGINAL = "original";
const MAX_MEDIA = 15;
const MAX_IMAGES = 9;
const MAX_VIDEOS = 3;
const MAX_AUDIOS = 3;
const SEGMENT_MAX_COUNT = 30;
const SEGMENT_MAX_MEDIA = MAX_MEDIA * 3;
const SEGMENT_MAX_IMAGES = MAX_IMAGES * 3;
const SEGMENT_MAX_VIDEOS = MAX_VIDEOS * 3;
const SEGMENT_MAX_AUDIOS = MAX_AUDIOS * 3;
const MEDIA_BUNDLE_TYPE = "MINIMAX_H3_MEDIA_BUNDLE";
const MEDIA_BRIDGE_GROUPS = Object.freeze([
    { type: "image", count: "image_count", max: MAX_IMAGES },
    { type: "video", count: "video_count", max: MAX_VIDEOS },
    { type: "audio", count: "audio_count", max: MAX_AUDIOS },
]);
const MEDIA_SPLITTER_GROUPS = Object.freeze([
    { type: "image", count: "image_count", max: 27 },
    { type: "video", count: "video_count", max: 9 },
    { type: "audio", count: "audio_count", max: 9 },
]);
const MEDIA_SPLITTER_OUTPUT_TYPES = Object.freeze({
    image: "IMAGE",
    video: "VIDEO",
    audio: "AUDIO",
});
const MEDIA_LOADER_GROUPS = Object.freeze([
    { type: "image", key: "images" },
    { type: "audio", key: "audios" },
    { type: "video", key: "videos" },
]);
const MEDIA_LOADER_INTERNAL_DRAG_TYPE = "application/x-h3-media-loader-type";
let mediaLoaderInternalDrag = null;
let mediaLoaderActiveAudio = null;
// True from beforeConfigureGraph until the whole graph is configured. Nodes
// created after the loader still hold their combo defaults while it renders.
let mediaLoaderGraphConfiguring = false;
const MIN_SECONDS = 0.2;
const MAX_SECONDS = 30;
const PROMPT_HISTORY_LIMIT = 120;
const PROMPT_UNDO_VERSION = "2026-08-05-editor-undo-shield-v1";
const CARET_SENTINEL = "\u200B";
const AUDIO_ICON_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='0.5' y='10' width='3' height='4' rx='1.5' fill='%2300e2bb'/%3E%3Crect x='5.5' y='7' width='3' height='10' rx='1.5' fill='%2300e2bb'/%3E%3Crect x='10.5' y='4' width='3' height='16' rx='1.5' fill='%2300e2bb'/%3E%3Crect x='15.5' y='7' width='3' height='10' rx='1.5' fill='%2300e2bb'/%3E%3Crect x='20.5' y='10' width='3' height='4' rx='1.5' fill='%2300e2bb'/%3E%3C/svg%3E";
const PRIMARY_BROWSER_LANGUAGE = String(globalThis.navigator?.language || globalThis.navigator?.languages?.[0] || "");
const ZH_BROWSER = /^(zh)(?:[-_]|$)/i.test(PRIMARY_BROWSER_LANGUAGE);
const IMAGE_REFERENCE_SIZES = [
    { value: "auto", zh: "\u5b98\u65b9\u7b56\u7565", en: "Official strategy" },
    { value: "short_1k", zh: "\u77ed\u8fb9 1K", en: "1K short edge" },
    { value: "short_1.5k", zh: "\u77ed\u8fb9 1.5K", en: "1.5K short edge" },
    { value: "short_2k", zh: "\u77ed\u8fb9 2K", en: "2K short edge" },
];
const TEXT = {
    image: ZH_BROWSER ? "\u56fe\u7247" : "Image",
    video: ZH_BROWSER ? "\u89c6\u9891" : "Video",
    audio: ZH_BROWSER ? "\u97f3\u9891" : "Audio",
    loadImage: ZH_BROWSER ? "\u52a0\u8f7d\u56fe\u7247" : "Load image",
    loadVideo: ZH_BROWSER ? "\u52a0\u8f7d\u89c6\u9891" : "Load video",
    loadAudio: ZH_BROWSER ? "\u52a0\u8f7d\u97f3\u9891" : "Load audio",
    deleteLink: ZH_BROWSER ? "\u5220\u9664" : "Delete",
    promptPlaceholder: "Prompt...",
    rawPromptPlaceholder: ZH_BROWSER ? "\u539f\u59cb\u63d0\u793a\u8bcd..." : "Raw prompt...",
    showRawPrompt: ZH_BROWSER ? "\u663e\u793a\u539f\u59cb\u63d0\u793a\u8bcd" : "Show raw prompt",
    showStructuredPrompt: ZH_BROWSER ? "\u8fd4\u56de\u7ed3\u6784\u5316\u7f16\u8f91" : "Back to structured editor",
    optimizePrompt: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u4f18\u5316\uff08\u57fa\u4e8e\u539f\u6587\u91cd\u65b0\u4f18\u5316\uff0c\u4f1a\u8986\u76d6\u5f53\u524d\u4f18\u5316\u7ed3\u679c\uff09" : "Optimize prompt (re-optimizes from the original text and overwrites the current optimized result)",
    promptSourceOriginal: ZH_BROWSER ? "\u539f\u6587" : "Original",
    promptSourceOptimized: ZH_BROWSER ? "\u4f18\u5316\u540e" : "Optimized",
    promptSourceEmptyHint: ZH_BROWSER ? "\u5c1a\u65e0\u4f18\u5316\u7ed3\u679c\uff0c\u53ef\u70b9\u201c\u2726\u201d\u751f\u6210\u6216\u76f4\u63a5\u5728\u201c\u4f18\u5316\u540e\u201d\u4e2d\u7f16\u5199" : "No optimized result yet. Click \u2726 to generate, or type directly here.",
    slotAdd: ZH_BROWSER ? "\u65b0\u589e\u63d0\u793a\u8bcd\u69fd\u4f4d\uff08\u590d\u5236\u5f53\u524d\u5185\u5bb9\uff09" : "Add prompt slot (copies current content)",
    slotAddFull: ZH_BROWSER ? "\u69fd\u4f4d\u5df2\u8fbe\u4e0a\u9650" : "Slot limit reached",
    slotRemove: ZH_BROWSER ? "\u5220\u9664\u6b64\u69fd\u4f4d" : "Remove this slot",
    slotRemoveConfirm: ZH_BROWSER ? "\u518d\u70b9\u4e00\u6b21\u786e\u8ba4\u5220\u9664" : "Click again to confirm",
    slotRemoveLabel: ZH_BROWSER ? "\u5220\u9664" : "Delete",
    slotRemoveLast: ZH_BROWSER ? "\u81f3\u5c11\u4fdd\u7559\u4e00\u4e2a\u69fd\u4f4d" : "At least one slot is required",
    slotRenameHint: ZH_BROWSER ? "\u70b9\u51fb\u7f16\u8f91\u69fd\u4f4d\u540d\u79f0" : "Click to edit slot name",
    slotRenamePlaceholder: ZH_BROWSER ? "\u8f93\u5165\u69fd\u4f4d\u540d\u79f0" : "Slot name",
    slotDefaultName: ZH_BROWSER ? "\u69fd" : "Slot",
    regeneratePrompt: ZH_BROWSER ? "\u91cd\u65b0\u751f\u6210" : "Regenerate",
    optimizerSettings: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u4f18\u5316\u8bbe\u7f6e" : "Prompt optimization settings",
    settingsOpen: ZH_BROWSER ? "\u6253\u5f00\u63d0\u793a\u8bcd\u4f18\u5316 API \u8bbe\u7f6e" : "Open prompt optimization API settings",
    settingsSave: ZH_BROWSER ? "\u4fdd\u5b58" : "Save",
    settingsCancel: ZH_BROWSER ? "\u53d6\u6d88" : "Cancel",
    settingsClose: ZH_BROWSER ? "\u5173\u95ed" : "Close",
    settingsSaved: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u4f18\u5316 API \u8bbe\u7f6e\u5df2\u4fdd\u5b58" : "Prompt optimization API settings saved",
    settingsLoadFailed: ZH_BROWSER ? "\u65e0\u6cd5\u8bfb\u53d6\u63d0\u793a\u8bcd\u4f18\u5316 API \u8bbe\u7f6e" : "Unable to load prompt optimization API settings",
    apiFormat: ZH_BROWSER ? "API \u683c\u5f0f" : "API format",
    apiUrl: ZH_BROWSER ? "API \u5730\u5740" : "API URL",
    apiKey: "API Key",
    apiModel: ZH_BROWSER ? "\u6a21\u578b\u540d" : "Model",
    promptLanguage: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u8bed\u8a00" : "Prompt language",
    promptGuide: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u65b9\u6848" : "Prompt Guide",
    readMedia: ZH_BROWSER ? "\u8bfb\u53d6\u5df2\u8fde\u63a5\u5a92\u4f53" : "Read connected media",
    optimizeOnRun: ZH_BROWSER ? "\u8fd0\u884c\u5de5\u4f5c\u6d41\u65f6\u81ea\u52a8\u4f18\u5316" : "Optimize when workflow runs",
    unloadOllamaAfterOptimize: ZH_BROWSER ? "\u4f18\u5316\u5b8c\u6210\u540e\u5378\u8f7d\u6a21\u578b" : "Unload model after optimization",
    optimizerMissing: ZH_BROWSER ? "\u8bf7\u586b\u5199 API \u5730\u5740\u548c\u6a21\u578b\u540d\uff1bGemini \u539f\u751f\u8fd8\u9700\u8981 API Key\u3002" : "Enter the API URL and model; Gemini Native also requires an API key.",
    optimizerFailed: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u4f18\u5316\u5931\u8d25" : "Prompt optimization failed",
    optimizerRunning: ZH_BROWSER ? "\u6b63\u5728\u4f18\u5316" : "Optimizing",
    optimizerCancel: ZH_BROWSER ? "\u4e2d\u65ad\u4f18\u5316" : "Stop optimization",
    optimizerDone: ZH_BROWSER ? "\u4f18\u5316\u5b8c\u6210" : "Optimization complete",
    optimizerError: ZH_BROWSER ? "\u4f18\u5316\u5931\u8d25" : "Optimization failed",
    optimizerWrittenToSlot: ZH_BROWSER ? "\u5df2\u5199\u5165\u69fd\u4f4d\uff1a" : "Written to slot: ",
    optimizerSlotRemoved: ZH_BROWSER ? "\u76ee\u6807\u69fd\u4f4d\u5df2\u5220\u9664\uff0c\u5df2\u4e22\u5f03\u672c\u6b21\u4f18\u5316\u7ed3\u679c" : "Target slot was deleted; the optimization result was discarded",
    promptExternalConnected: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u6765\u81ea\u5916\u90e8\u6587\u672c\u8fde\u63a5" : "Prompt supplied by external text input",
    referencePromptPlaceholder: ZH_BROWSER ? "Prompt... \u8f93\u5165 @ \u5f15\u7528\u5df2\u8fde\u63a5\u7d20\u6750" : "Prompt... Type @ to reference connected media",
    mentionTitle: ZH_BROWSER ? "\u5f15\u7528\u7d20\u6750" : "Reference media",
    mentionEmpty: ZH_BROWSER ? "\u5148\u5c06\u7d20\u6750\u8fde\u63a5\u5230\u4e3b\u8282\u70b9" : "Connect media to the main node first",
    mainTitle: "MiniMax H3 Easy",
    selectedVideoContextTitle: ZH_BROWSER ? "MiniMax H3 Easy 已选视频上下文" : "MiniMax H3 Easy Selected Video Context",
    loaderTitle: ZH_BROWSER ? "MiniMax H3 Easy \u52a0\u8f7d\u5668" : "MiniMax H3 Easy Loader",
    adapterTitle: ZH_BROWSER ? "MiniMax H3 Easy \u6a21\u578b\u4e2d\u8f6c" : "MiniMax H3 Easy Model Bridge",
    imageAdapterTitle: ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247\u6a21\u578b\u4e2d\u8f6c" : "MiniMax H3 Easy Image Model Bridge",
    mediaBridgeTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5a92\u4f53\u4e2d\u8f6c" : "MiniMax H3 Easy Media Bridge",
    mediaLoaderTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5a92\u4f53\u52a0\u8f7d\u5668" : "MiniMax H3 Easy Media Loader",
    mediaLoaderAdvancedTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5a92\u4f53\u52a0\u8f7d\u5668\uff08\u8fdb\u9636\uff09" : "MiniMax H3 Easy Media Loader (Advanced)",
    mediaLoaderAdvancedMenuTitle: ZH_BROWSER ? "\u5a92\u4f53\u52a0\u8f7d\u5668\uff08\u8fdb\u9636\uff09" : "Media Loader (Advanced)",
    mediaLoaderFetchPreview: ZH_BROWSER ? "\u83b7\u53d6\u9884\u89c8" : "Fetch previews",
    mediaLoaderFetchingPreview: ZH_BROWSER ? "\u83b7\u53d6\u4e2d\u2026" : "Fetching\u2026",
    mediaLoaderNoPreviewSource: ZH_BROWSER
        ? "\u6ca1\u6709\u53ef\u83b7\u53d6\u9884\u89c8\u7684\u63a5\u5165\u7d20\u6750"
        : "No wired media needs a preview",
    mediaLoaderLinkedTitle: ZH_BROWSER ? "\u6765\u81ea\u8282\u70b9\u8fde\u7ebf" : "From node connection",
    mediaSplitterTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5a92\u4f53\u62c6\u5206" : "MiniMax H3 Easy Media Splitter",
    mediaLoaderMenuTitle: ZH_BROWSER ? "\u5a92\u4f53\u52a0\u8f7d\u5668" : "Media Loader",
    mediaLoaderAll: ZH_BROWSER ? "\u5a92\u4f53\u8d44\u6e90" : "Media resources",
    mediaLoaderImages: ZH_BROWSER ? "\u56fe\u7247" : "Images",
    mediaLoaderAudio: ZH_BROWSER ? "\u97f3\u9891" : "Audio",
    mediaLoaderVideos: ZH_BROWSER ? "\u89c6\u9891" : "Videos",
    mediaLoaderUpload: ZH_BROWSER ? "\u4e0a\u4f20\u5a92\u4f53" : "Upload media",
    mediaLoaderDrop: ZH_BROWSER ? "\u91ca\u653e\u4ee5\u6dfb\u52a0\u5a92\u4f53" : "Drop to add media",
    mediaLoaderReplace: ZH_BROWSER ? "\u66ff\u6362" : "Replace",
    mediaLoaderRemove: ZH_BROWSER ? "\u5220\u9664" : "Remove",
    mediaLoaderEnable: ZH_BROWSER ? "\u542f\u7528\u7d20\u6750" : "Enable media",
    mediaLoaderDisable: ZH_BROWSER ? "\u505c\u7528\u7d20\u6750" : "Disable media",
    mediaLoaderDisabled: ZH_BROWSER ? "\u5df2\u505c\u7528\uff0c\u4e0d\u53c2\u4e0e\u751f\u6210\u6216\u63d0\u793a\u8bcd\u4f18\u5316" : "Disabled; excluded from generation and prompt optimization",
    mediaLoaderPlay: ZH_BROWSER ? "\u64ad\u653e" : "Play",
    mediaLoaderPause: ZH_BROWSER ? "\u6682\u505c" : "Pause",
    mediaLoaderEmpty: ZH_BROWSER ? "\u6682\u65e0\u5a92\u4f53" : "No media",
    mediaLoaderLimit: ZH_BROWSER ? "\u5df2\u8fbe\u8be5\u5206\u533a\u4e0a\u9650" : "This section is full",
    mediaLoaderUnsupported: ZH_BROWSER ? "\u53ea\u652f\u6301\u56fe\u7247\u3001\u97f3\u9891\u6216\u89c6\u9891\u6587\u4ef6" : "Only image, audio, and video files are supported",
    mediaLoaderSolo: ZH_BROWSER ? "\u72ec\u594f\uff08\u53ea\u542f\u7528\u6b64\u9879\uff09" : "Solo (enable only this)",
    mediaViewerPreview: ZH_BROWSER ? "\u5a92\u4f53\u9884\u89c8" : "Media preview",
    mediaViewerClose: ZH_BROWSER ? "\u5173\u95ed" : "Close",
    mediaViewerOpenOriginal: ZH_BROWSER ? "\u6253\u5f00\u539f\u6587\u4ef6\u2197" : "Open original \u2197",
    mediaViewerLocation: ZH_BROWSER ? "\u4f4d\u7f6e" : "Location",
    outputTitle: ZH_BROWSER ? "MiniMax H3 Easy \u8f93\u51fa" : "MiniMax H3 Easy Output",
    samplerTitle: ZH_BROWSER ? "MiniMax H3 Easy \u91c7\u6837" : "MiniMax H3 Easy Sample",
    selfLiftTitle: "MiniMax H3 Easy SelfLift",
    samplingPlan: ZH_BROWSER ? "\u91c7\u6837\u65b9\u6848" : "Sampling plan",
    sampledLatent: ZH_BROWSER ? "\u91c7\u6837 Latent" : "Sampled latent",
    transitionStep: ZH_BROWSER ? "\u4f4e\u5206\u8fa8\u7387\u6b65\u6570" : "Low-resolution steps",
    lowresScale: ZH_BROWSER ? "\u4f4e\u5206\u8fa8\u7387\u6bd4\u4f8b" : "Low-resolution scale",
    upscalerModel: ZH_BROWSER ? "Latent \u653e\u5927\u6a21\u578b" : "Latent upscaler model",
    cfg: "CFG",
    rho: "Rho",
    wMin: "W Min",
    wMax: "W Max",
    upscalerDevice: ZH_BROWSER ? "\u653e\u5927\u8bbe\u5907" : "Upscaler device",
    upscalerPrecision: ZH_BROWSER ? "\u653e\u5927\u7cbe\u5ea6" : "Upscaler precision",
    upscalerChunking: ZH_BROWSER ? "\u65f6\u95f4\u5206\u5757\u653e\u5927" : "Temporal chunked upscale",
    category: "MiniMax H3 Easy",
    mode: ZH_BROWSER ? "\u6a21\u5f0f" : "Mode",
    audioMode: ZH_BROWSER ? "\u97f3\u9891\u6a21\u5f0f" : "Audio mode",
    prompt: ZH_BROWSER ? "\u63d0\u793a\u8bcd" : "Prompt",
    resolution: ZH_BROWSER ? "\u5206\u8fa8\u7387" : "Resolution",
    aspectRatio: ZH_BROWSER ? "\u5bbd\u9ad8\u6bd4" : "Aspect ratio",
    width: ZH_BROWSER ? "\u5bbd\u5ea6" : "Width",
    height: ZH_BROWSER ? "\u9ad8\u5ea6" : "Height",
    seconds: ZH_BROWSER ? "\u79d2\u6570" : "Seconds",
    advanced: ZH_BROWSER ? "\u9ad8\u7ea7\u9009\u9879" : "Advanced options",
    promptOptimizerSettings: ZH_BROWSER ? "\u6253\u5f00\u63d0\u793a\u8bcd\u4f18\u5316 API \u8bbe\u7f6e" : "Optimizer settings",
    promptOptimizerSceneGuide: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u65b9\u6848" : "Prompt Guide",
    contextPromptOptimizerMode: ZH_BROWSER ? "\u4f18\u5316\u65b9\u5f0f" : "Context optimization mode",
    contextPromptOptimizerConcurrency: ZH_BROWSER ? "\u5e76\u53d1\u6570" : "Optimization concurrency",
    fps: ZH_BROWSER ? "\u5e27\u7387 (FPS)" : "Frame rate (FPS)",
    keyframeRole: ZH_BROWSER ? "\u9996\u5c3e\u5e27\u8bbe\u7f6e" : "First/last frame setup",
    refImageSize: ZH_BROWSER ? "\u53c2\u8003\u56fe\u5c3a\u5bf8" : "Reference size",
    referenceMentionMode: ZH_BROWSER ? "@\u5f15\u7528\u65b9\u5f0f" : "@ reference mode",
    mentionByFilename: ZH_BROWSER ? "\u6309\u6587\u4ef6\u540d" : "By filename",
    mentionByIndex: ZH_BROWSER ? "\u6309\u5e8f\u53f7" : "By index",
    bundle: ZH_BROWSER ? "H3 \u6a21\u578b\u7ec4\u5408" : "H3 model bundle",
    imageBundle: ZH_BROWSER ? "H3 \u56fe\u7247\u6a21\u578b\u7ec4\u5408" : "H3 image bundle",
    imageModelInput: ZH_BROWSER ? "\u56fe\u7247\u4e3b\u6a21\u578b" : "Image model",
    imageVae: ZH_BROWSER ? "\u56fe\u7247 VAE" : "Image VAE",
    fl2vaModel: ZH_BROWSER ? "FL2VA \u6a21\u578b" : "FL2VA model",
    ref2vaModel: ZH_BROWSER ? "REF2VA \u6a21\u578b" : "REF2VA model",
    textEncoder: ZH_BROWSER ? "\u6587\u672c\u7f16\u7801\u5668" : "Text encoder",
    videoVae: ZH_BROWSER ? "\u89c6\u9891 VAE" : "Video VAE",
    audioVae: ZH_BROWSER ? "\u97f3\u9891 VAE" : "Audio VAE",
    noneModel: ZH_BROWSER ? "\u65e0" : "None",
    outputModel: "Model",
    outputConditioning: "Conditioning",
    outputLatent: "Latent",
    outputVideoVae: "Video VAE",
    outputAudioVae: "Audio VAE",
    outputFps: "FPS",
    outputContext: "H3 Context",
    inputMedia: "Media",
    selectedVideoInput: ZH_BROWSER ? "候选视频" : "Selected video",
    selectedVideoSegmentMode: ZH_BROWSER ? "候选视频分段方式" : "Candidate segmentation",
    selectedVideoTimeCuts: ZH_BROWSER ? "时间切点（秒）" : "Time cut points (seconds)",
    selectedVideoFrameCuts: ZH_BROWSER ? "帧切点（24 FPS）" : "Frame cut points (24 FPS)",
    mediaBundle: ZH_BROWSER ? "\u5a92\u4f53\u5305" : "Media bundle",
    imageCount: ZH_BROWSER ? "\u56fe\u7247\u6570\u91cf" : "Image count",
    videoCount: ZH_BROWSER ? "\u89c6\u9891\u6570\u91cf" : "Video count",
    audioCount: ZH_BROWSER ? "\u97f3\u9891\u6570\u91cf" : "Audio count",
    mediaSplitterEmptyOutputMode: ZH_BROWSER ? "\u7a7a\u7aef\u53e3\u5904\u7406" : "Empty output handling",
    seedLabel: "Seed",
    segmentSeeds: ZH_BROWSER ? "\u5206\u6bb5 Seed\uff08\u53ef\u9009\uff09" : "Segment seeds (optional)",
    segmentRenderTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5206\u6bb5\u91c7\u6837" : "MiniMax H3 Easy Segment Sample",
    segmentRefineTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5206\u6bb5\u4e8c\u91c7" : "MiniMax H3 Easy Segment Refine",
    segmentRefine2DTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5206\u6bb5\u4e8c\u91c7\uff082D\uff09" : "MiniMax H3 Easy Segment Refine (2D)",
    segmentSampleSetupTitle: ZH_BROWSER ? "MiniMax H3 Easy \u91c7\u6837\u8bbe\u7f6e" : "MiniMax H3 Easy Sample Setup",
    segmentSampleSetupPort: ZH_BROWSER ? "\u91c7\u6837\u8bbe\u7f6e" : "Sample Setup",
    segmentStepTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5206\u6bb5\u6b65\u9aa4" : "MiniMax H3 Easy Segment Step",
    segmentCollectTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5206\u6bb5\u6c47\u603b" : "MiniMax H3 Easy Segment Collect",
    segmentDecodeTitle: ZH_BROWSER ? "MiniMax H3 Easy \u5206\u6bb5\u89e3\u7801" : "MiniMax H3 Easy Segment Decode",
    contextSegmentsTitle: ZH_BROWSER ? "MiniMax H3 Easy \u4e0a\u4e0b\u6587\u5206\u6bb5" : "MiniMax H3 Easy Context Segments",
    segmentSeconds: ZH_BROWSER ? "\u5206\u6bb5\u79d2\u6570" : "Segment seconds",
    segmentSecondsHint: ZH_BROWSER ? "\u9017\u53f7\u5206\u9694\u6bcf\u6bb5\u65f6\u957f\uff0c\u4f8b\u5982 10,8,5" : "Comma separated seconds per segment, e.g. 10,8,5",
     contextLength: ZH_BROWSER ? "\u4e0a\u4e0b\u6587\u5e27\u6570" : "Context frames",
    continuityMode: ZH_BROWSER ? "\u8fde\u7eed\u65b9\u5f0f" : "Continuity mode",
    segmentResult: ZH_BROWSER ? "\u5206\u6bb5\u7ed3\u679c" : "Segments",
    segmentPreview: ZH_BROWSER ? "\u9884\u89c8" : "Preview",
    refineMode: ZH_BROWSER ? "\u4e8c\u91c7\u653e\u5927\u6a21\u5f0f" : "Refine mode",
    refineExecution: ZH_BROWSER ? "\u4e8c\u91c7\u6267\u884c\u65b9\u5f0f" : "Refine execution",
    segmentIndex: ZH_BROWSER ? "\u5206\u6bb5\u5e8f\u53f7" : "Segment index",
    previousSegment: ZH_BROWSER ? "\u4e0a\u4e00\u5206\u6bb5" : "Previous segment",
    promptOverride: ZH_BROWSER ? "\u63d0\u793a\u8bcd\u8986\u76d6" : "Prompt override",
    tileWidth: ZH_BROWSER ? "Tile \u5bbd\u5ea6" : "Tile width",
    tileHeight: ZH_BROWSER ? "Tile \u9ad8\u5ea6" : "Tile height",
    tileOverlap: ZH_BROWSER ? "Tile \u91cd\u53e0\u533a" : "Tile overlap",
    tileFade: ZH_BROWSER ? "Tile \u63a5\u7f1d\u6e10\u53d8" : "Tile seam fade",
    latentUpscaleSizing: ZH_BROWSER ? "\u4e0a\u91c7\u6837\u5c3a\u5bf8\u65b9\u5f0f" : "Upscale sizing",
    latentUpscaleMegapixels: ZH_BROWSER ? "\u76ee\u6807\u50cf\u7d20\u91cf\uff08MP\uff09" : "Target megapixels",
    latentUpscaleSharpness: ZH_BROWSER ? "\u9510\u5ea6\u6863\u4f4d" : "Sharpness",
    latentUpscaleChunkFrames: ZH_BROWSER ? "\u5206\u5757\u5e27\u6570\uff080=\u5173\uff09" : "Chunk frames (0 = off)",
};
const OPTION_DEFS = {
    mode: {
        [MODE_IMAGE]: ZH_BROWSER ? "\u56fe\u751f\u6216\u9996\u5c3e\u5e27" : "I2V or First/Last Frame",
        [MODE_REFERENCE]: ZH_BROWSER ? "\u53c2\u8003\u751f\u89c6\u9891" : "Reference-to-video",
        [MODE_DIGITAL_HUMAN]: ZH_BROWSER ? "\u6570\u5b57\u4eba" : "Digital Human",
        [MODE_SEGMENTS]: ZH_BROWSER ? "\u4e0a\u4e0b\u6587\u5206\u6bb5" : "Context Segments",
    },
    audio_mode: {
        [CONTEXT_AUDIO_GENERATED]: ZH_BROWSER ? "\u9ed8\u8ba4" : "Default",
        [MODE_DIGITAL_HUMAN]: ZH_BROWSER ? "\u6570\u5b57\u4eba" : "Digital Human",
    },
    keyframe_role: {
        first: ZH_BROWSER ? "\u9996\u5e27\u4f18\u5148" : "First frame priority",
        last: ZH_BROWSER ? "\u5c3e\u5e27\u4f18\u5148" : "Last frame priority",
    },
    ref_image_size: {
        [REF_IMAGE_MATCH]: ZH_BROWSER ? "\u5339\u914d\u751f\u6210\u5206\u8fa8\u7387" : "Match generation size",
        [REF_IMAGE_1K]: ZH_BROWSER ? "1K \u9762\u79ef\uff08\u7ea61MP\uff09" : "1K area (~1MP)",
        [REF_IMAGE_15K]: ZH_BROWSER ? "1.5K \u9762\u79ef\uff08\u7ea62.25MP\uff09" : "1.5K area (~2.25MP)",
        [REF_IMAGE_2K]: ZH_BROWSER ? "2K \u9762\u79ef\uff08\u7ea64MP\uff09" : "2K area (~4MP)",
        [REF_IMAGE_ORIGINAL]: ZH_BROWSER ? "\u539f\u56fe\uff08\u4e0d\u7f29\u653e\uff09" : "Original (no scaling)",
    },
    reference_mention_mode: {
        filename: ZH_BROWSER ? "\u6309\u6587\u4ef6\u540d" : "By filename",
        index: ZH_BROWSER ? "\u6309\u5e8f\u53f7" : "By index",
    },
    refine_execution: {
        whole_segment: "Standard",
        tiled_low_vram: "Low VRAM Tile",
    },
    refine_mode: {
        pixel_resize: "Pixel Resize",
        latent_upscale: "Latent Upscale",
    },
    // Sizing selector for the external 2D upscaler. Values are the exact
    // display strings that node dispatches on, so no alias table is needed.
    latent_upscale_sizing: {
        "scale by multiplier": ZH_BROWSER ? "\u6309\u500d\u6570\u653e\u5927" : "Scale by multiplier",
        "target dimensions": ZH_BROWSER ? "\u6307\u5b9a\u5bbd\u9ad8" : "Target dimensions",
        "megapixels": ZH_BROWSER ? "\u6309\u50cf\u7d20\u91cf" : "Megapixels",
    },
    continuity_mode: {
        [CONTINUITY_LATENT]: "Motion Context",
        [CONTINUITY_GUIDE]: "RGB Guide",
        [CONTINUITY_SOFT_AV]: "Soft AV Prefix",
        [CONTINUITY_HARD_AV]: "Hard AV Prefix",
    },
    prompt_optimizer_api_format: {
        openai: ZH_BROWSER ? "OpenAI \u517c\u5bb9" : "OpenAI Compatible",
        responses: "OpenAI Responses",
        gemini: ZH_BROWSER ? "Gemini \u539f\u751f" : "Gemini Native",
        ollama: "Ollama",
    },
    prompt_optimizer_scene_guide: {
        none: ZH_BROWSER ? "\u901a\u7528" : "General only",
    },
    prompt_optimizer_language: {
        en: ZH_BROWSER ? "English" : "English",
        zh: ZH_BROWSER ? "\u4e2d\u6587" : "Chinese",
    },
    context_prompt_optimizer_mode: {
        whole_sequence: ZH_BROWSER ? "\u6574\u4f53\u4f18\u5316" : "Whole sequence",
        per_segment: ZH_BROWSER ? "\u9010\u6bb5\u4f18\u5316" : "Per segment",
    },
    selected_video_segment_mode: {
        [SELECTED_VIDEO_SEGMENT_WHOLE]: ZH_BROWSER ? "整段视频" : "Whole video",
        [SELECTED_VIDEO_SEGMENT_TIME_CUTS]: ZH_BROWSER ? "按时间切分" : "Split by time",
        [SELECTED_VIDEO_SEGMENT_FRAME_CUTS]: ZH_BROWSER ? "按帧切分" : "Split by frame",
    },
    empty_output_mode: {
        block_missing: ZH_BROWSER ? "默认（跳过缺失输出）" : "Default (Skip Missing Outputs)",
        allow_none: ZH_BROWSER ? "允许空输出（None）" : "Allow empty outputs (None)",
    },
    resolution: {
        "360P": "360P",
        "416P": "416P",
        "480P": "480P",
        "540P": "540P",
        "640P": "640P",
        "720P": "720P",
        "768P": "768P",
        "832P": "832P",
        "928P": "928P",
        "1024P": "1024P",
        "1080P": "1080P",
        [RESOLUTION_CUSTOM]: "Custom",
    },
    aspect_ratio: {
        "1:1": "1:1",
        "2:3": "2:3",
        "3:2": "3:2",
        "3:4": "3:4",
        "4:3": "4:3",
        "9:16": "9:16",
        "16:9": "16:9",
        "21:9": "21:9",
    },
};
const OPTION_ALIASES = {
    mode: {
        [MODE_IMAGE]: MODE_IMAGE,
        "\u56fe\u751f\u6216\u9996\u5c3e\u5e27": MODE_IMAGE,
        "\u56fe\u751f\u6216\u9996\u5c3e\u5e27\u89c6\u9891": MODE_IMAGE,
        "I2V or First/Last Frame": MODE_IMAGE,
        [MODE_REFERENCE]: MODE_REFERENCE,
        "\u53c2\u8003\u751f\u89c6\u9891": MODE_REFERENCE,
        "Reference-to-video": MODE_REFERENCE,
        [MODE_DIGITAL_HUMAN]: MODE_DIGITAL_HUMAN,
        "\u6570\u5b57\u4eba": MODE_DIGITAL_HUMAN,
        "Digital Human": MODE_DIGITAL_HUMAN,
        [MODE_SEGMENTS]: MODE_SEGMENTS,
        "\u4e0a\u4e0b\u6587\u5206\u6bb5": MODE_SEGMENTS,
        "Context Segments": MODE_SEGMENTS,
    },
    audio_mode: {
        [CONTEXT_AUDIO_GENERATED]: CONTEXT_AUDIO_GENERATED,
        "\u751f\u6210\u97f3\u9891": CONTEXT_AUDIO_GENERATED,
        "Generated Audio": CONTEXT_AUDIO_GENERATED,
        [MODE_DIGITAL_HUMAN]: MODE_DIGITAL_HUMAN,
        "\u6570\u5b57\u4eba\uff08Media \u97f3\u9891\u9a71\u52a8\uff09": MODE_DIGITAL_HUMAN,
        "Digital Human (Media Audio Drive)": MODE_DIGITAL_HUMAN,
    },
    keyframe_role: {
        first: "first",
        "\u9996\u5e27\u4f18\u5148": "first",
        "First frame priority": "first",
        last: "last",
        "\u5c3e\u5e27\u4f18\u5148": "last",
        "Last frame priority": "last",
    },
    ref_image_size: {
        [REF_IMAGE_MATCH]: REF_IMAGE_MATCH,
        "\u5339\u914d\u751f\u6210\u5206\u8fa8\u7387": REF_IMAGE_MATCH,
        "Match generation size": REF_IMAGE_MATCH,
        [REF_IMAGE_1K]: REF_IMAGE_1K,
        "\u77ed\u8fb9\u6700\u59271K\u50cf\u7d20": REF_IMAGE_1K,
        "Max 1K Short Edge": REF_IMAGE_1K,
        "1K \u9762\u79ef\uff08\u7ea61MP\uff09": REF_IMAGE_1K,
        "1K area (~1MP)": REF_IMAGE_1K,
        [REF_IMAGE_15K]: REF_IMAGE_15K,
        "1.5K \u9762\u79ef\uff08\u7ea62.25MP\uff09": REF_IMAGE_15K,
        "1.5K area (~2.25MP)": REF_IMAGE_15K,
        [REF_IMAGE_2K]: REF_IMAGE_2K,
        "\u77ed\u8fb9\u6700\u59272K\u50cf\u7d20": REF_IMAGE_2K,
        "Max 2K Short Edge": REF_IMAGE_2K,
        "2K \u9762\u79ef\uff08\u7ea64MP\uff09": REF_IMAGE_2K,
        "2K area (~4MP)": REF_IMAGE_2K,
        [REF_IMAGE_ORIGINAL]: REF_IMAGE_ORIGINAL,
        "\u539f\u56fe\uff08\u4e0d\u7f29\u653e\uff09": REF_IMAGE_ORIGINAL,
        "Original (no scaling)": REF_IMAGE_ORIGINAL,
    },
    reference_mention_mode: {
        filename: "filename",
        "\u6309\u6587\u4ef6\u540d": "filename",
        "By filename": "filename",
        index: "index",
        "\u6309\u5e8f\u53f7": "index",
        "By index": "index",
    },
    context_prompt_optimizer_mode: {
        whole_sequence: "whole_sequence",
        "\u6574\u4f53\u4f18\u5316": "whole_sequence",
        "Whole sequence": "whole_sequence",
        per_segment: "per_segment",
        "\u9010\u6bb5\u4f18\u5316": "per_segment",
        "Per segment": "per_segment",
    },
    continuity_mode: {
        [CONTINUITY_LATENT]: CONTINUITY_LATENT,
        "Motion Context": CONTINUITY_LATENT,
        "Latent Guide": CONTINUITY_LATENT,
        [CONTINUITY_GUIDE]: CONTINUITY_GUIDE,
        "RGB Guide": CONTINUITY_GUIDE,
        [CONTINUITY_SOFT_AV]: CONTINUITY_SOFT_AV,
        "Soft AV Prefix": CONTINUITY_SOFT_AV,
        [CONTINUITY_HARD_AV]: CONTINUITY_HARD_AV,
        "Hard AV Prefix": CONTINUITY_HARD_AV,
    },
    empty_output_mode: {
        block_missing: "block_missing",
        "跳过缺失输出": "block_missing",
        "Skip Missing Outputs": "block_missing",
        "默认（跳过缺失输出）": "block_missing",
        "Default (Skip Missing Outputs)": "block_missing",
        "原有模式": "block_missing",
        "原有模式（空端口不报错）": "block_missing",
        "原有模式（阻断空端口分支）": "block_missing",
        "Original (missing outputs do not error)": "block_missing",
        "Original (block missing-output branches)": "block_missing",
        original: "block_missing",
        "original mode": "block_missing",
        // Development builds briefly exposed a separate strict/count-check
        // choice.  Map those saved values to the preserved original mode so
        // old local test workflows remain displayable after its removal.
        strict: "block_missing",
        "媒体数量校验": "block_missing",
        "Media Count Check": "block_missing",
        "\u4e25\u683c\u6a21\u5f0f": "block_missing",
        "\u4e25\u683c\u6a21\u5f0f\uff08\u5a92\u4f53\u4e0d\u8db3\u65f6\u62a5\u9519\uff09": "block_missing",
        "Strict (error if media is missing)": "block_missing",
        "strict mode": "block_missing",
        error: "block_missing",
        allow_none: "allow_none",
        none: "allow_none",
        "\u5141\u8bb8\u7a7a\u8f93\u51fa": "allow_none",
        "\u5141\u8bb8\u7a7a\u8f93\u51fa\uff08None\uff09": "allow_none",
        "Allow empty outputs (None)": "allow_none",
        "allow empty outputs": "allow_none",
    },
};
const COLOR_IMAGE = "#5aa9f0";
const COLOR_LINK_BORDER = "rgba(0,0,0,0.5)";
const COMFY_NATIVE_LINK_COLOR = "#9A9";
const LABELS = {
    image: TEXT.image,
    video: TEXT.video,
    audio: TEXT.audio,
};
const LOADERS = {
    image: { classType: "LoadImage", label: TEXT.loadImage },
    video: { classType: "LoadVideo", label: TEXT.loadVideo },
    audio: { classType: "LoadAudio", label: TEXT.loadAudio },
};

let installed = false;
let patchedCanvas = false;
let patchedPrompt = false;
let linkMenu = null;
let createMenu = null;
let quickCreateCaptureCanvas = null;
let quickCreateCaptureCleanup = null;
let activePromptNode = null;
let lastCapturedDropAt = 0;
let deferredCreateMenuPending = false;
let deferredCreateMenuToken = 0;
const videoThumbnailCache = new Map();
let mentionPreviewRefreshTimer = null;
let suppressNativeDropUntil = 0;
let nativeSearchSuppressStyle = null;
let releaseCreateMenuLinkHold = null;
let nativeThemeWatcherInstalled = false;
let lastVueNodesMode = null;

function nodeMatchesClass(node, className, displayName, installedMarker) {
    if (!node) return false;
    if (node.constructor?.prototype?.[installedMarker]) return true;
    const candidates = [
        node.comfyClass,
        node.type,
        node.constructor?.comfyClass,
        node.constructor?.type,
        node.constructor?.nodeData?.name,
        node.constructor?.nodeData?.display_name,
        node.title,
    ];
    return candidates.some((value) => value != null && [className, displayName].includes(String(value)));
}

function isTarget(node) {
    return nodeMatchesClass(node, NODE_CLASS, TEXT.mainTitle, "__h3EasyNodeInstalled")
        || isImageNode(node)
        || nodeMatchesClass(node, CONTEXT_SEGMENTS_CLASS, TEXT.contextSegmentsTitle, "__h3ContextSegmentsNodeInstalled")
        || nodeMatchesClass(node, SELECTED_VIDEO_CONTEXT_CLASS, TEXT.selectedVideoContextTitle, "__h3SelectedVideoContextNodeInstalled");
}

function isImageNode(node) {
    return nodeMatchesClass(node, IMAGE_CLASS, "MiniMax H3 Easy Image", "__h3EasyImageInstalled");
}

function isImageLoader(node) {
    return nodeMatchesClass(node, IMAGE_LOADER_CLASS, "MiniMax H3 Easy Image Loader", "__h3EasyImageLoaderInstalled");
}

function isImageAdapter(node) {
    return nodeMatchesClass(node, IMAGE_ADAPTER_CLASS, TEXT.imageAdapterTitle, "__h3EasyImageAdapterInstalled");
}

function isImageOutput(node) {
    return nodeMatchesClass(node, IMAGE_OUTPUT_CLASS, "MiniMax H3 Easy Image Output", "__h3EasyImageOutputInstalled");
}

function isContextSegmentsNode(node) {
    return nodeMatchesClass(node, CONTEXT_SEGMENTS_CLASS, TEXT.contextSegmentsTitle, "__h3ContextSegmentsNodeInstalled");
}

function isSelectedVideoContextNode(node) {
    return nodeMatchesClass(node, SELECTED_VIDEO_CONTEXT_CLASS, TEXT.selectedVideoContextTitle, "__h3SelectedVideoContextNodeInstalled");
}

function isSelectedVideoContextSegmented(node) {
    if (!isSelectedVideoContextNode(node)) return false;
    const mode = canonicalOption(
        "selected_video_segment_mode",
        getWidgetValue(node, "segment_mode", SELECTED_VIDEO_SEGMENT_WHOLE),
    );
    return mode !== SELECTED_VIDEO_SEGMENT_WHOLE;
}

function isSegmentRefineNode(node) {
    return nodeMatchesClass(node, SEGMENT_REFINE_CLASS, TEXT.segmentRefineTitle, "__h3SegmentRefineInstalled");
}

function isSegmentRefine2DNode(node) {
    return nodeMatchesClass(
        node,
        SEGMENT_REFINE_2D_CLASS,
        TEXT.segmentRefine2DTitle,
        "__h3SegmentRefine2DInstalled",
    );
}

/** True for either segment second-pass node (3D bundled or external 2D). */
function isAnySegmentRefineNode(node) {
    return isSegmentRefineNode(node) || isSegmentRefine2DNode(node);
}

function isSegmentSampleSetupNode(node) {
    return nodeMatchesClass(node, SEGMENT_SAMPLE_SETUP_CLASS, TEXT.segmentSampleSetupTitle, "__h3SegmentSampleSetupInstalled");
}

function isSegmentStepNode(node) {
    return nodeMatchesClass(node, SEGMENT_STEP_CLASS, TEXT.segmentStepTitle, "__h3SegmentStepInstalled");
}

function isSegmentCollectNode(node) {
    return nodeMatchesClass(node, SEGMENT_COLLECT_CLASS, TEXT.segmentCollectTitle, "__h3SegmentCollectInstalled");
}

function isLoader(node) {
    return nodeMatchesClass(node, LOADER_CLASS, TEXT.loaderTitle, "__h3EasyLoaderInstalled");
}

function isAdapter(node) {
    return nodeMatchesClass(node, ADAPTER_CLASS, TEXT.adapterTitle, "__h3EasyAdapterInstalled");
}

function isMediaBridge(node) {
    return nodeMatchesClass(node, MEDIA_BRIDGE_CLASS, TEXT.mediaBridgeTitle, "__h3EasyMediaBridgeInstalled");
}

function isMediaSplitter(node) {
    return nodeMatchesClass(node, MEDIA_SPLITTER_CLASS, TEXT.mediaSplitterTitle, "__h3EasyMediaSplitterInstalled");
}

function isMediaLoader(node) {
    return nodeMatchesClass(node, MEDIA_LOADER_CLASS, TEXT.mediaLoaderTitle, "__h3EasyMediaLoaderInstalled")
        || isMediaLoaderAdvanced(node);
}

/** The advanced loader is a separate node; never treat it as a plain library. */
function isMediaLoaderAdvanced(node) {
    return nodeMatchesClass(
        node,
        MEDIA_LOADER_ADVANCED_CLASS,
        TEXT.mediaLoaderAdvancedTitle,
        "__h3EasyMediaLoaderAdvancedInstalled",
    );
}

// Consumers that can hold a wired/virtual media library. The advanced loader is
// one of them: it accepts media instead of only accepting uploads.
function isMediaConsumer(node) {
    return isTarget(node) || isMediaLoaderAdvanced(node);
}

function isMediaBridgeOutput(node, sourceSlot = 0, sourceType = "") {
    if (isMediaBridge(node) || isMediaLoader(node)) return true;
    const output = node?.outputs?.[Number(sourceSlot) || 0] || {};
    const type = String(sourceType || output.type || "").trim().toUpperCase();
    return type === MEDIA_BUNDLE_TYPE || String(output.name || "").toLowerCase() === "media_bundle";
}

function isOutput(node) {
    return nodeMatchesClass(node, OUTPUT_CLASS, TEXT.outputTitle, "__h3EasyOutputInstalled");
}

function mediaBridgeGroupForInput(name) {
    const match = /^(image|video|audio)_(\d+)$/.exec(String(name || ""));
    if (!match) return null;
    return { type: match[1], index: Number(match[2]) };
}

function isMediaBridgeManagedInputName(name) {
    return Boolean(mediaBridgeGroupForInput(name));
}

function mediaBridgeCount(node, group) {
    const raw = Number(getWidget(node, group.count)?.value);
    if (!Number.isFinite(raw)) return 0;
    return Math.max(0, Math.min(group.max, Math.floor(raw)));
}

function desiredMediaBridgeInputNames(node) {
    const names = [];
    for (const group of MEDIA_BRIDGE_GROUPS) {
        for (let index = 1; index <= mediaBridgeCount(node, group); index += 1) {
            names.push(`${group.type}_${index}`);
        }
    }
    return names;
}

function clampMediaBridgeWidgetValue(widget, group, value) {
    if (!widget) return 0;
    const parsed = Number.parseInt(value ?? widget.value ?? 0, 10);
    const clamped = Number.isFinite(parsed) ? Math.max(0, Math.min(group.max, parsed)) : 0;
    widget.value = clamped;
    return clamped;
}

function mediaBridgeInputLabel(name) {
    const parsed = mediaBridgeGroupForInput(name);
    if (!parsed) return String(name || "");
    const label = TEXT[parsed.type] || parsed.type;
    return `${label} ${parsed.index}`;
}

function findInputByName(node, name) {
    return (node?.inputs || []).find((input) => input?.name === name) || null;
}

function removeMediaBridgeInputAt(node, index) {
    if (typeof node.removeInput === "function") {
        node.removeInput(index);
        return;
    }
    if (node.inputs?.[index]?.link != null) node.disconnectInput?.(index);
    node.inputs?.splice(index, 1);
}

function updateMediaBridgeInputLinkTargets(node) {
    const graph = node?.graph || app.graph;
    if (!graph || !Array.isArray(node?.inputs)) return;
    node.inputs.forEach((input, index) => {
        if (input?.link == null) return;
        const link = getNativeGraphLink(graph, input.link);
        if (link) link.target_slot = index;
    });
}

function rebuildMediaBridgeInputs(node, desiredNames) {
    const desired = new Set(desiredNames);
    const desiredOrder = new Map(desiredNames.map((name, index) => [name, index]));
    const seen = new Set();
    const removeSlots = [];

    for (let index = 0; index < (node.inputs || []).length; index += 1) {
        const input = node.inputs[index];
        if (!isMediaBridgeManagedInputName(input?.name)) continue;
        if (!desired.has(input.name) || seen.has(input.name)) removeSlots.push(index);
        else seen.add(input.name);
    }
    for (const slot of removeSlots.reverse()) removeMediaBridgeInputAt(node, slot);

    let changed = removeSlots.length > 0;
    for (const name of desiredNames) {
        if (findInputByName(node, name)) continue;
        if (typeof node.addInput === "function") node.addInput(name, "*");
        else {
            node.inputs ||= [];
            node.inputs.push({ name, type: "*", link: null });
        }
        changed = true;
    }

    const managed = [];
    const unmanaged = [];
    for (const input of node.inputs || []) {
        if (!isMediaBridgeManagedInputName(input?.name)) {
            unmanaged.push(input);
            continue;
        }
        if (!desired.has(input.name)) continue;
        input.type ||= "*";
        const label = mediaBridgeInputLabel(input.name);
        setLocalizedSlotLabel(input, label);
        input.display_name = label;
        managed.push(input);
    }
    managed.sort((a, b) => desiredOrder.get(a.name) - desiredOrder.get(b.name));
    const sorted = [...managed, ...unmanaged];
    const orderChanged = sorted.length !== (node.inputs || []).length
        || sorted.some((input, index) => input !== node.inputs[index]);
    if (changed || orderChanged) {
        node.inputs ||= [];
        node.inputs.splice(0, node.inputs.length, ...sorted);
        updateMediaBridgeInputLinkTargets(node);
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        node.graph?.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
        return true;
    }
    return false;
}

function mediaBridgeSignature(node) {
    return MEDIA_BRIDGE_GROUPS.map((group) => mediaBridgeCount(node, group)).join(":");
}

function updateMediaBridgeWidgets(node, options = {}) {
    if (!node || node.__h3MediaBridgeUpdating) return false;
    node.__h3MediaBridgeUpdating = true;
    try {
        const desiredNames = desiredMediaBridgeInputNames(node);
        const signature = mediaBridgeSignature(node);
        if (!options.force && node.__h3MediaBridgeSignature === signature) return false;
        node.__h3MediaBridgeSignature = signature;
        const changed = rebuildMediaBridgeInputs(node, desiredNames);
        localizeNodeInstance(node);
        refreshVueNodeWidgets(node);
        if (changed) repairNodeLayout(node);
        return changed;
    } finally {
        node.__h3MediaBridgeUpdating = false;
    }
}

function trimMediaBridgeNodeDataInputs(nodeData) {
    if (!nodeData?.input) return;
    const managed = /^(image|video|audio)_\d+$/;
    for (const section of ["required", "optional"]) {
        if (!nodeData.input[section] || typeof nodeData.input[section] !== "object") continue;
        for (const name of Object.keys(nodeData.input[section])) {
            if (managed.test(name)) delete nodeData.input[section][name];
        }
    }
    if (Array.isArray(nodeData.input_order?.required)) {
        nodeData.input_order.required = nodeData.input_order.required.filter((name) => !managed.test(String(name)));
    }
    if (Array.isArray(nodeData.input_order?.optional)) {
        nodeData.input_order.optional = nodeData.input_order.optional.filter((name) => !managed.test(String(name)));
    }
}

function canonicalOption(name, value) {
    const raw = String(value ?? "");
    if (name === "ref_image_size" && ["Official default", "\u5b98\u65b9\u9ed8\u8ba4", "Model default", "\u6a21\u578b\u9ed8\u8ba4"].includes(raw)) return "auto";
    if (name === "ref_image_size") {
        const imageSize = IMAGE_REFERENCE_SIZES.find((item) => [item.value, item.zh, item.en].includes(raw));
        if (imageSize) return imageSize.value;
    }
    const alias = OPTION_ALIASES[name]?.[raw];
    if (alias !== undefined) return alias;
    const definition = OPTION_DEFS[name];
    if (definition) {
        for (const [key, label] of Object.entries(definition)) {
            if (raw === key || raw === label) return key;
        }
    }
    return raw;
}

function canonicalPromptGuide(value) {
    const raw = String(value ?? "");
    const found = PROMPT_GUIDES.find((item) => raw === item.value || raw === item.zh || raw === item.en);
    return found?.value || "none";
}

function promptGuideLanguage(value) {
    return String(value || "en").toLowerCase() === "zh" ? "zh" : "en";
}

function promptGuidesForLanguage(language) {
    const normalized = promptGuideLanguage(language);
    return PROMPT_GUIDES.filter((item) => !Array.isArray(item.languages) || item.languages.includes(normalized));
}

function promptGuideOptionsForLanguage(language) {
    return Object.fromEntries(
        promptGuidesForLanguage(language).map((item) => [item.value, ZH_BROWSER ? item.zh : item.en]),
    );
}

function canonicalPromptGuideForLanguage(value, language) {
    const raw = String(value ?? "");
    const found = promptGuidesForLanguage(language).find(
        (item) => raw === item.value || raw === item.zh || raw === item.en,
    );
    return found?.value || "none";
}

function localizeComboWidget(widget, node = null) {
    const name = String(widget?.name || "");
    // Image ratios need no translation; preserve the image backend's full list.
    if (isImageNode(node) && name === "aspect_ratio") return;
    if (name === "prompt_optimizer_scene_guide") {
        const current = canonicalPromptGuide(widget?.value);
        widget.options ||= {};
        widget.options.values = PROMPT_GUIDES.map((item) => ZH_BROWSER ? item.zh : item.en);
        widget.value = PROMPT_GUIDES.find((item) => item.value === current)?.[ZH_BROWSER ? "zh" : "en"] || widget.value;
        widget.__h3PromptGuideLocalized = true;
        return;
    }
    let definition = name === "segment_mode"
        ? OPTION_DEFS.selected_video_segment_mode
        : OPTION_DEFS[name];
    if (isImageNode(node) && name === "resolution") {
        definition = { "1K": "1K", "1.5K": "1.5K", "2K": "2K", "3K": "3K", "4K": "4K", custom: OPTION_DEFS.resolution.custom };
    }
    if (isImageNode(node) && name === "ref_image_size") {
        definition = Object.fromEntries(IMAGE_REFERENCE_SIZES.map((item) => [item.value, ZH_BROWSER ? item.zh : item.en]));
    }
    if (name === "mode" && node) {
        definition = isContextSegmentsNode(node)
            ? { [MODE_SEGMENTS]: OPTION_DEFS.mode[MODE_SEGMENTS] }
            : {
                [MODE_IMAGE]: OPTION_DEFS.mode[MODE_IMAGE],
                [MODE_REFERENCE]: OPTION_DEFS.mode[MODE_REFERENCE],
                [MODE_DIGITAL_HUMAN]: OPTION_DEFS.mode[MODE_DIGITAL_HUMAN],
            };
    }
    if (!widget || !definition) return;
    const current = canonicalOption(name, widget.value);
    widget.__h3OptionName = name;
    widget.options ||= {};
    widget.options.values = Object.values(definition);
    widget.value = definition[current] ?? widget.value;
}

function isNoneModelValue(value) {
    const normalized = String(value ?? "").trim().toLowerCase();
    return normalized === "none" || normalized === "\u65e0";
}

function localizeOptionalModelWidget(widget) {
    if (!widget) return;
    widget.options ||= {};
    const values = Array.isArray(widget.options.values) ? widget.options.values : [];
    widget.options.values = [...new Set(values.map((value) => isNoneModelValue(value) ? TEXT.noneModel : value))];
    if (isNoneModelValue(widget.value)) widget.value = TEXT.noneModel;
}

function setLocalizedSlotLabel(slot, label) {
    if (!slot || !label) return;
    slot.label = label;
    slot.localized_name = label;
}

function localizeNodeInstance(node) {
    if (!node) return;
    if (isImageOutput(node)) {
        node.title = ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247\u8f93\u51fa" : "MiniMax H3 Easy Image Output";
        for (const input of node.inputs || []) {
            if (input.name === "h3_image_context") setLocalizedSlotLabel(input, "H3 Image Context");
        }
        const labels = { positive: TEXT.outputConditioning, negative: "Negative", latent: TEXT.outputLatent, vae: "Image VAE" };
        for (const output of node.outputs || []) if (labels[output.name]) setLocalizedSlotLabel(output, labels[output.name]);
        return;
    }
    if (isImageLoader(node)) {
        node.title = ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247\u6a21\u578b\u52a0\u8f7d\u5668" : "MiniMax H3 Easy Image Loader";
        const labels = {
            image_model: ZH_BROWSER ? "\u56fe\u7247\u4e3b\u6a21\u578b" : "Image model",
            text_encoder: TEXT.textEncoder,
            image_vae: ZH_BROWSER ? "\u56fe\u7247 VAE" : "Image VAE",
        };
        for (const widget of node.widgets || []) if (labels[widget.name]) widget.label = labels[widget.name];
        for (const output of node.outputs || []) setLocalizedSlotLabel(output, ZH_BROWSER ? "H3 \u56fe\u7247\u6a21\u578b\u7ec4\u5408" : "H3 image bundle");
        return;
    }
    if (isImageAdapter(node)) {
        node.title = TEXT.imageAdapterTitle;
        const labels = {
            image_model: TEXT.imageModelInput,
            text_encoder: TEXT.textEncoder,
            image_vae: TEXT.imageVae,
        };
        for (const input of node.inputs || []) if (labels[input.name]) setLocalizedSlotLabel(input, labels[input.name]);
        for (const output of node.outputs || []) setLocalizedSlotLabel(output, TEXT.imageBundle);
        return;
    }
    if (isMediaSplitter(node)) {
        node.title = TEXT.mediaSplitterTitle;
        const countLabels = {
            image_count: TEXT.imageCount,
            video_count: TEXT.videoCount,
            audio_count: TEXT.audioCount,
            empty_output_mode: TEXT.mediaSplitterEmptyOutputMode,
        };
        for (const widget of node.widgets || []) {
            if (countLabels[widget.name]) widget.label = countLabels[widget.name];
            localizeComboWidget(widget, node);
        }
        for (const input of node.inputs || []) {
            if (input.name === "media_bundle") setLocalizedSlotLabel(input, TEXT.mediaBundle);
        }
        for (const output of node.outputs || []) {
            if (mediaSplitterGroupForOutput(output.name)) {
                setLocalizedSlotLabel(output, mediaSplitterOutputLabel(output.name));
            }
        }
        return;
    }
    if (isMediaLoader(node)) {
        node.title = isMediaLoaderAdvanced(node) ? TEXT.mediaLoaderAdvancedTitle : TEXT.mediaLoaderTitle;
        const outputLabels = { media_bundle: TEXT.mediaBundle };
        for (const output of node.outputs || []) {
            const key = String(output.name || "").toLowerCase();
            if (outputLabels[key]) setLocalizedSlotLabel(output, outputLabels[key]);
        }
        if (isMediaLoaderAdvanced(node)) {
            for (const input of node.inputs || []) {
                if (String(input.name || "") === "media") setLocalizedSlotLabel(input, TEXT.inputMedia);
            }
        }
        return;
    }
    if (isMediaBridge(node)) {
        node.title = TEXT.mediaBridgeTitle;
        const countLabels = {
            image_count: TEXT.imageCount,
            video_count: TEXT.videoCount,
            audio_count: TEXT.audioCount,
        };
        for (const widget of node.widgets || []) {
            if (countLabels[widget.name]) widget.label = countLabels[widget.name];
        }
        for (const input of node.inputs || []) {
            if (isMediaBridgeManagedInputName(input.name)) setLocalizedSlotLabel(input, mediaBridgeInputLabel(input.name));
        }
        for (const output of node.outputs || []) {
            if (String(output.name || "").toLowerCase() === "media_bundle") setLocalizedSlotLabel(output, TEXT.mediaBundle);
        }
        return;
    }
    if (isLoader(node)) {
        node.title = TEXT.loaderTitle;
        const labels = { fl2va_model: TEXT.fl2vaModel, ref2va_model: TEXT.ref2vaModel, text_encoder: TEXT.textEncoder, video_vae: TEXT.videoVae, audio_vae: TEXT.audioVae };
        for (const widget of node.widgets || []) {
            if (labels[widget.name]) widget.label = labels[widget.name];
            if (widget.name === "fl2va_model" || widget.name === "ref2va_model") localizeOptionalModelWidget(widget);
        }
        for (const input of node.inputs || []) if (labels[input.name]) setLocalizedSlotLabel(input, labels[input.name]);
        return;
    }
    if (isAdapter(node)) {
        node.title = TEXT.adapterTitle;
        const labels = { fl2va_model: TEXT.fl2vaModel, ref2va_model: TEXT.ref2vaModel, text_encoder: TEXT.textEncoder, video_vae: TEXT.videoVae, audio_vae: TEXT.audioVae };
        for (const input of node.inputs || []) if (labels[input.name]) setLocalizedSlotLabel(input, labels[input.name]);
        for (const output of node.outputs || []) if (String(output.name || "").toLowerCase() === "h3_bundle") setLocalizedSlotLabel(output, TEXT.bundle);
        return;
    }
    if (isOutput(node)) {
        node.title = TEXT.outputTitle;
        for (const input of node.inputs || []) {
            if (input.name === "h3_context") setLocalizedSlotLabel(input, TEXT.outputContext);
        }
        const outputLabels = { positive: TEXT.outputConditioning, latent: TEXT.outputLatent, video_vae: TEXT.outputVideoVae, audio_vae: TEXT.outputAudioVae, fps: TEXT.outputFps };
        for (const output of node.outputs || []) {
            const key = String(output.name || "").toLowerCase();
            if (outputLabels[key]) setLocalizedSlotLabel(output, outputLabels[key]);
        }
        return;
    }
    if (nodeMatchesClass(node, EASY_SAMPLER_CLASS, TEXT.samplerTitle, "__h3EasySamplerInstalled")) {
        node.title = TEXT.samplerTitle;
        for (const widget of node.widgets || []) {
            if (widget.name === "seed") widget.label = TEXT.seedLabel;
        }
        const inputLabels = {
            h3_context: TEXT.outputContext,
            model: TEXT.outputModel,
            sampling_plan: TEXT.samplingPlan,
        };
        for (const input of node.inputs || []) {
            if (inputLabels[input.name]) setLocalizedSlotLabel(input, inputLabels[input.name]);
        }
        for (const output of node.outputs || []) {
            if (output.name === "sampled_latent") setLocalizedSlotLabel(output, TEXT.sampledLatent);
        }
        return;
    }
    if (nodeMatchesClass(node, SELFLIFT_STRATEGY_CLASS, TEXT.selfLiftTitle, "__h3SelfLiftStrategyInstalled")) {
        node.title = TEXT.selfLiftTitle;
        const labels = {
            transition_step: TEXT.transitionStep,
            lowres_scale: TEXT.lowresScale,
            upscaler_model: TEXT.upscalerModel,
            advanced: TEXT.advanced,
            cfg: TEXT.cfg,
            rho: TEXT.rho,
            w_min: TEXT.wMin,
            w_max: TEXT.wMax,
            upscaler_device: TEXT.upscalerDevice,
            upscaler_precision: TEXT.upscalerPrecision,
            upscaler_chunking: TEXT.upscalerChunking,
        };
        for (const widget of node.widgets || []) {
            if (labels[widget.name]) widget.label = labels[widget.name];
            if (widget.name === "upscaler_model") localizeOptionalModelWidget(widget);
        }
        for (const output of node.outputs || []) {
            if (output.name === "sampling_plan") setLocalizedSlotLabel(output, TEXT.samplingPlan);
        }
        return;
    }
    if (nodeMatchesClass(node, SEGMENT_RENDER_CLASS, TEXT.segmentRenderTitle, "__h3SegmentRenderInstalled")) {
        node.title = TEXT.segmentRenderTitle;
        const widgetLabels = { seed: TEXT.seedLabel, segment_seeds: TEXT.segmentSeeds };
        for (const widget of node.widgets || []) {
            if (widgetLabels[widget.name]) widget.label = widgetLabels[widget.name];
        }
        const inputLabels = { h3_context: TEXT.outputContext, model: TEXT.outputModel, sampling_plan: TEXT.samplingPlan };
        for (const input of node.inputs || []) {
            if (inputLabels[input.name]) setLocalizedSlotLabel(input, inputLabels[input.name]);
        }
        const outputLabels = { segments: TEXT.segmentResult };
        for (const output of node.outputs || []) {
            if (outputLabels[output.name]) setLocalizedSlotLabel(output, outputLabels[output.name]);
        }
        return;
    }
    if (isSegmentStepNode(node)) {
        node.title = TEXT.segmentStepTitle;
        const widgetLabels = {
            seed: TEXT.seedLabel,
        };
        for (const widget of node.widgets || []) {
            if (widgetLabels[widget.name]) widget.label = widgetLabels[widget.name];
            localizeComboWidget(widget, node);
        }
        const inputLabels = {
            sample_setup: TEXT.segmentSampleSetupPort,
            previous_segment: TEXT.previousSegment,
            prompt_override: TEXT.promptOverride,
        };
        for (const input of node.inputs || []) {
            if (inputLabels[input.name]) setLocalizedSlotLabel(input, inputLabels[input.name]);
        }
        for (const output of node.outputs || []) {
            if (output.name === "segment") setLocalizedSlotLabel(output, TEXT.segmentResult);
        }
        return;
    }
    if (isSegmentSampleSetupNode(node)) {
        node.title = TEXT.segmentSampleSetupTitle;
        const inputLabels = {
            h3_context: TEXT.outputContext,
            model: TEXT.outputModel,
            sampling_plan: TEXT.samplingPlan,
        };
        for (const input of node.inputs || []) {
            if (inputLabels[input.name]) setLocalizedSlotLabel(input, inputLabels[input.name]);
        }
        for (const [index, output] of (node.outputs || []).entries()) {
            if (index === 0 || output.name === "setup" || output.name === "sample_setup") {
                setLocalizedSlotLabel(output, TEXT.segmentSampleSetupPort);
            }
        }
        return;
    }
    if (isSegmentCollectNode(node)) {
        node.title = TEXT.segmentCollectTitle;
        for (const input of node.inputs || []) {
            if (input.name === "final_segment") setLocalizedSlotLabel(input, TEXT.segmentResult);
        }
        for (const output of node.outputs || []) {
            if (output.name === "segments") setLocalizedSlotLabel(output, TEXT.segmentResult);
        }
        return;
    }
    if (isSegmentRefine2DNode(node)) {
        node.title = TEXT.segmentRefine2DTitle;
        const widgetLabels = {
            refine_mode: TEXT.refineMode,
            refine_execution: TEXT.refineExecution,
            tile_width: TEXT.tileWidth,
            tile_height: TEXT.tileHeight,
            tile_overlap: TEXT.tileOverlap,
            tile_fade: TEXT.tileFade,
            segment_seeds: TEXT.segmentSeeds,
            latent_upscale_sizing: TEXT.latentUpscaleSizing,
            latent_upscale_megapixels: TEXT.latentUpscaleMegapixels,
            latent_upscale_sharpness: TEXT.latentUpscaleSharpness,
            latent_upscale_chunk_frames: TEXT.latentUpscaleChunkFrames,
        };
        for (const widget of node.widgets || []) {
            if (widgetLabels[widget.name]) widget.label = widgetLabels[widget.name];
            localizeComboWidget(widget, node);
        }
        const inputLabels = { h3_context: TEXT.outputContext, segments: TEXT.segmentResult, model: TEXT.outputModel };
        for (const input of node.inputs || []) {
            if (inputLabels[input.name]) setLocalizedSlotLabel(input, inputLabels[input.name]);
        }
        const outputLabels = { refined_segments: TEXT.segmentResult };
        for (const output of node.outputs || []) {
            if (outputLabels[output.name]) setLocalizedSlotLabel(output, outputLabels[output.name]);
        }
        return;
    }
    if (nodeMatchesClass(node, SEGMENT_REFINE_CLASS, TEXT.segmentRefineTitle, "__h3SegmentRefineInstalled")) {
        node.title = TEXT.segmentRefineTitle;
        const widgetLabels = {
            refine_mode: TEXT.refineMode,
            refine_execution: TEXT.refineExecution,
            tile_width: TEXT.tileWidth,
            tile_height: TEXT.tileHeight,
            tile_overlap: TEXT.tileOverlap,
            tile_fade: TEXT.tileFade,
            segment_seeds: TEXT.segmentSeeds,
        };
        for (const widget of node.widgets || []) {
            if (widgetLabels[widget.name]) widget.label = widgetLabels[widget.name];
            localizeComboWidget(widget, node);
        }
        const inputLabels = { h3_context: TEXT.outputContext, segments: TEXT.segmentResult, model: TEXT.outputModel };
        for (const input of node.inputs || []) {
            if (inputLabels[input.name]) setLocalizedSlotLabel(input, inputLabels[input.name]);
        }
        const outputLabels = { refined_segments: TEXT.segmentResult };
        for (const output of node.outputs || []) {
            if (outputLabels[output.name]) setLocalizedSlotLabel(output, outputLabels[output.name]);
        }
        return;
    }
    if (nodeMatchesClass(node, SEGMENT_DECODE_CLASS, TEXT.segmentDecodeTitle, "__h3SegmentDecodeInstalled")) {
        node.title = TEXT.segmentDecodeTitle;
        for (const input of node.inputs || []) {
            if (input.name === "segments") setLocalizedSlotLabel(input, TEXT.segmentResult);
        }
        const outputLabels = { preview: TEXT.segmentPreview };
        for (const output of node.outputs || []) {
            if (outputLabels[output.name]) setLocalizedSlotLabel(output, outputLabels[output.name]);
        }
        return;
    }
    if (!isTarget(node)) return;
    node.title = isImageNode(node)
        ? (ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247" : "MiniMax H3 Easy Image")
        : isContextSegmentsNode(node)
        ? TEXT.contextSegmentsTitle
        : isSelectedVideoContextNode(node)
            ? TEXT.selectedVideoContextTitle
            : TEXT.mainTitle;
    const labels = { mode: TEXT.mode, prompt: TEXT.prompt, selected_video: TEXT.selectedVideoInput, segment_mode: TEXT.selectedVideoSegmentMode, segment_cuts: TEXT.selectedVideoTimeCuts, audio_mode: TEXT.audioMode, resolution: TEXT.resolution, aspect_ratio: TEXT.aspectRatio, width: TEXT.width, height: TEXT.height, seconds: TEXT.seconds, advanced: TEXT.advanced, prompt_optimizer_settings: TEXT.promptOptimizerSettings, prompt_optimizer_scene_guide: TEXT.promptOptimizerSceneGuide, context_prompt_optimizer_mode: TEXT.contextPromptOptimizerMode, context_prompt_optimizer_concurrency: TEXT.contextPromptOptimizerConcurrency, fps: TEXT.fps, keyframe_role: TEXT.keyframeRole, ref_image_size: TEXT.refImageSize, reference_mention_mode: TEXT.referenceMentionMode, segment_seconds: TEXT.segmentSeconds, context_length: TEXT.contextLength, continuity_mode: TEXT.continuityMode };
    for (const widget of node.widgets || []) {
        if (labels[widget.name]) widget.label = labels[widget.name];
        localizeComboWidget(widget, node);
    }
    for (const input of node.inputs || []) {
        if (input.name === "h3_bundle") setLocalizedSlotLabel(input, TEXT.bundle);
        if (input.name === "h3_image_bundle") setLocalizedSlotLabel(input, ZH_BROWSER ? "H3 \u56fe\u7247\u6a21\u578b\u7ec4\u5408" : "H3 image bundle");
        if (input.name === "media") setLocalizedSlotLabel(input, isImageNode(node) ? (ZH_BROWSER ? "\u53c2\u8003\u56fe\u7247" : "Reference images") : TEXT.inputMedia);
        if (input.name === "selected_video") setLocalizedSlotLabel(input, TEXT.selectedVideoInput);
    }
    const outputLabels = isImageNode(node)
        ? { model: TEXT.outputModel, h3_image_context: "H3 Image Context" }
        : { model: TEXT.outputModel, h3_context: TEXT.outputContext };
    for (const output of node.outputs || []) {
        const key = String(output.name || "").toLowerCase();
        if (outputLabels[key]) setLocalizedSlotLabel(output, outputLabels[key]);
    }
}

function localizeNodeDefinition(nodeData) {
    if (nodeData?.name === IMAGE_OUTPUT_CLASS) {
        nodeData.display_name = ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247\u8f93\u51fa" : "MiniMax H3 Easy Image Output";
        nodeData.category = TEXT.category;
        return;
    }
    if (nodeData?.name === IMAGE_CLASS || nodeData?.name === IMAGE_LOADER_CLASS || nodeData?.name === IMAGE_ADAPTER_CLASS) {
        nodeData.display_name = nodeData.name === IMAGE_CLASS
            ? (ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247" : "MiniMax H3 Easy Image")
            : nodeData.name === IMAGE_LOADER_CLASS
            ? (ZH_BROWSER ? "MiniMax H3 Easy \u56fe\u7247\u6a21\u578b\u52a0\u8f7d\u5668" : "MiniMax H3 Easy Image Loader")
            : TEXT.imageAdapterTitle;
        nodeData.category = TEXT.category;
        return;
    }
    if (!nodeData || ![NODE_CLASS, CONTEXT_SEGMENTS_CLASS, SELECTED_VIDEO_CONTEXT_CLASS, LOADER_CLASS, ADAPTER_CLASS, MEDIA_LOADER_CLASS, MEDIA_LOADER_ADVANCED_CLASS, MEDIA_BRIDGE_CLASS, MEDIA_SPLITTER_CLASS, OUTPUT_CLASS, EASY_SAMPLER_CLASS, SELFLIFT_STRATEGY_CLASS, SEGMENT_RENDER_CLASS, SEGMENT_SAMPLE_SETUP_CLASS, SEGMENT_STEP_CLASS, SEGMENT_COLLECT_CLASS, SEGMENT_REFINE_CLASS, SEGMENT_REFINE_2D_CLASS, SEGMENT_DECODE_CLASS].includes(nodeData.name)) return;
    nodeData.display_name = nodeData.name === LOADER_CLASS
        ? TEXT.loaderTitle
        : nodeData.name === ADAPTER_CLASS
            ? TEXT.adapterTitle
            : nodeData.name === MEDIA_LOADER_CLASS
                ? TEXT.mediaLoaderTitle
            : nodeData.name === MEDIA_LOADER_ADVANCED_CLASS
                ? TEXT.mediaLoaderAdvancedTitle
            : nodeData.name === MEDIA_BRIDGE_CLASS
            ? TEXT.mediaBridgeTitle
            : nodeData.name === MEDIA_SPLITTER_CLASS
            ? TEXT.mediaSplitterTitle
            : nodeData.name === OUTPUT_CLASS
            ? TEXT.outputTitle
            : nodeData.name === EASY_SAMPLER_CLASS
            ? TEXT.samplerTitle
            : nodeData.name === SELFLIFT_STRATEGY_CLASS
            ? TEXT.selfLiftTitle
              : nodeData.name === SEGMENT_RENDER_CLASS
              ? TEXT.segmentRenderTitle
              : nodeData.name === SEGMENT_SAMPLE_SETUP_CLASS
              ? TEXT.segmentSampleSetupTitle
              : nodeData.name === SEGMENT_STEP_CLASS
             ? TEXT.segmentStepTitle
             : nodeData.name === SEGMENT_COLLECT_CLASS
             ? TEXT.segmentCollectTitle
             : nodeData.name === SEGMENT_REFINE_CLASS
            ? TEXT.segmentRefineTitle
            : nodeData.name === SEGMENT_REFINE_2D_CLASS
            ? TEXT.segmentRefine2DTitle
            : nodeData.name === SEGMENT_DECODE_CLASS
            ? TEXT.segmentDecodeTitle
            : nodeData.name === CONTEXT_SEGMENTS_CLASS
            ? TEXT.contextSegmentsTitle
            : nodeData.name === SELECTED_VIDEO_CONTEXT_CLASS
            ? TEXT.selectedVideoContextTitle
            : TEXT.mainTitle;
    nodeData.category = TEXT.category;
}

function getWidget(node, name) {
    return node?.widgets?.find((widget) => widget?.name === name) || null;
}

function getWidgetValue(node, name, fallback = "") {
    const widget = getWidget(node, name);
    return widget?.value ?? fallback;
}

function linkedInputValue(node, inputName) {
    const input = node?.inputs?.find((candidate) => String(candidate?.name || "") === String(inputName || ""));
    if (!input || input.link == null) return { found: false, value: undefined };
    const graph = node?.graph || app.graph;
    const link = getNativeGraphLink(graph, input.link);
    if (!link) return { found: false, value: undefined };
    const sourceId = link.origin_id ?? link.originId ?? link.from_id ?? link.fromId;
    const sourceNode = link.origin_node || link.originNode || link.fromNode || link.sourceNode
        || graph?.getNodeById?.(Number(sourceId));
    if (!sourceNode) return { found: false, value: undefined };
    const sourceSlot = Number(link.origin_slot ?? link.originSlot ?? link.from_slot ?? link.fromSlot ?? 0);
    const output = sourceNode.outputs?.[Number.isFinite(sourceSlot) ? sourceSlot : 0];
    const widgetName = output?.widget?.name || output?.widget?.widgetName || null;
    const sourceWidget = widgetName
        ? getWidget(sourceNode, widgetName)
        : sourceNode.widgets?.length === 1 ? sourceNode.widgets[0] : null;
    if (sourceWidget && sourceWidget.value !== undefined) {
        return { found: true, value: sourceWidget.value };
    }
    if (sourceNode.value !== undefined && typeof sourceNode.value !== "object") {
        return { found: true, value: sourceNode.value };
    }
    return { found: false, value: undefined };
}

function linkedInputSourceNode(node, inputName) {
    const input = node?.inputs?.find((candidate) => String(candidate?.name || "") === String(inputName || ""));
    if (!input || input.link == null) return null;
    const graph = node?.graph || app.graph;
    const link = getNativeGraphLink(graph, input.link);
    if (!link) return null;
    const sourceId = link.origin_id ?? link.originId ?? link.from_id ?? link.fromId;
    const directSource = link.origin_node || link.originNode || link.fromNode || link.sourceNode;
    if (directSource && typeof directSource === "object") return directSource;
    return graph?.getNodeById?.(Number(sourceId)) || null;
}

function asBoolean(value, fallback = false) {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["", "0", "false", "off", "no"].includes(normalized)) return false;
        if (["1", "true", "on", "yes"].includes(normalized)) return true;
    }
    return value == null ? fallback : Boolean(value);
}

function isReferenceMode(node) {
    const mode = canonicalOption("mode", getWidgetValue(node, "mode", MODE_IMAGE));
    return mode === MODE_REFERENCE || mode === MODE_DIGITAL_HUMAN;
}

function mediaSplitterGroupForOutput(name) {
    const match = /^(image|video|audio)_(\d+)$/.exec(String(name || ""));
    if (!match) return null;
    return { type: match[1], index: Number(match[2]) };
}

function mediaSplitterCount(node, group) {
    const raw = Number(getWidget(node, group.count)?.value);
    if (!Number.isFinite(raw)) return 0;
    return Math.max(0, Math.min(group.max, Math.floor(raw)));
}

function desiredMediaSplitterOutputNames(node) {
    const names = [];
    for (const group of MEDIA_SPLITTER_GROUPS) {
        for (let index = 1; index <= mediaSplitterCount(node, group); index += 1) {
            names.push(`${group.type}_${index}`);
        }
    }
    return names;
}

function clampMediaSplitterWidgetValue(widget, group, value) {
    if (!widget) return 0;
    const parsed = Number.parseInt(value ?? widget.value ?? 0, 10);
    const clamped = Number.isFinite(parsed) ? Math.max(0, Math.min(group.max, parsed)) : 0;
    widget.value = clamped;
    return clamped;
}

function mediaSplitterOutputLabel(name) {
    const parsed = mediaSplitterGroupForOutput(name);
    if (!parsed) return String(name || "");
    const label = TEXT[parsed.type] || parsed.type;
    return `${label} ${parsed.index}`;
}

function mediaSplitterOutputType(name) {
    const parsed = mediaSplitterGroupForOutput(name);
    return parsed ? (MEDIA_SPLITTER_OUTPUT_TYPES[parsed.type] || "*") : "*";
}

function trimMediaSplitterNodeDataOutputs(nodeData) {
    if (!nodeData) return;
    const managed = /^(image|video|audio)_\d+$/;
    const names = Array.isArray(nodeData.output_name) ? nodeData.output_name : null;
    const outputTypes = Array.isArray(nodeData.output) ? nodeData.output : null;
    if (names && outputTypes) {
        const keep = names
            .map((name, index) => ({ name: String(name || ""), index }))
            .filter(({ name }) => !managed.test(name))
            .map(({ index }) => index);
        const filterByKeep = (value) => Array.isArray(value) ? keep.map((index) => value[index]) : value;
        nodeData.output = filterByKeep(outputTypes);
        nodeData.output_name = filterByKeep(names);
        if (Array.isArray(nodeData.output_is_list)) nodeData.output_is_list = filterByKeep(nodeData.output_is_list);
        if (Array.isArray(nodeData.output_tooltips)) nodeData.output_tooltips = filterByKeep(nodeData.output_tooltips);
        return;
    }
    // Older ComfyUI builds may expose a frontend `outputs` array instead of
    // the object-info parallel arrays. Keep the same cleanup compatible there.
    if (Array.isArray(nodeData.outputs)) {
        nodeData.outputs = nodeData.outputs.filter((output) => !managed.test(String(output?.name || "")));
    }
}

function updateMediaSplitterOutputLinkTargets(node) {
    const graph = node?.graph || app.graph;
    if (!graph || !Array.isArray(node?.outputs)) return;
    node.outputs.forEach((output, index) => {
        const rawLinks = Array.isArray(output?.links)
            ? output.links
            : output?.link == null ? [] : [output.link];
        for (const linkId of rawLinks) {
            const link = getNativeGraphLink(graph, linkId);
            if (!link) continue;
            // LiteGraph uses origin_slot. The aliases cover the current Vue
            // graph adapter and older workflow snapshots without changing
            // the link's identity.
            link.origin_slot = index;
            if ("originSlot" in link) link.originSlot = index;
            if ("from_slot" in link) link.from_slot = index;
            if ("fromSlot" in link) link.fromSlot = index;
        }
    });
}

function resizeMediaSplitterToContent(node) {
    if (!node || typeof node.computeSize !== "function" || typeof node.setSize !== "function") return;
    const measured = node.computeSize();
    if (!Array.isArray(measured) || !Number.isFinite(Number(measured[1]))) return;
    const currentWidth = Math.max(240, Number(node.size?.[0]) || 0, Number(measured[0]) || 0);
    const currentHeight = Number(node.size?.[1]) || 0;
    const targetHeight = Math.max(1, Math.ceil(Number(measured[1])));
    // Splitter has no expandable content area, so keeping the height equal to
    // its active output list avoids the giant 45-port box left by the static
    // backend schema. Width is preserved when the user made it wider.
    if (Math.abs(currentHeight - targetHeight) > 1) node.setSize([currentWidth, targetHeight]);
}

function removeMediaSplitterOutputAt(node, index) {
    const output = node?.outputs?.[index];
    const graph = node?.graph || app.graph;
    const links = Array.isArray(output?.links)
        ? [...output.links]
        : output?.link == null ? [] : [output.link];
    if (typeof node.removeOutput !== "function" && graph?.removeLink) {
        for (const linkId of links) graph.removeLink(linkId);
    }
    if (typeof node.removeOutput === "function") {
        node.removeOutput(index);
        return;
    }
    node.outputs?.splice(index, 1);
}

function rebuildMediaSplitterOutputs(node, desiredNames) {
    const desired = new Set(desiredNames);
    const desiredOrder = new Map(desiredNames.map((name, index) => [name, index]));
    const removeSlots = [];
    const seen = new Set();
    for (let index = 0; index < (node.outputs || []).length; index += 1) {
        const output = node.outputs[index];
        if (!mediaSplitterGroupForOutput(output?.name)) continue;
        if (!desired.has(output.name) || seen.has(output.name)) removeSlots.push(index);
        else seen.add(output.name);
    }
    for (const slot of removeSlots.reverse()) removeMediaSplitterOutputAt(node, slot);

    let changed = removeSlots.length > 0;
    for (const name of desiredNames) {
        if (node.outputs?.some((output) => output?.name === name)) continue;
        if (typeof node.addOutput === "function") node.addOutput(name, mediaSplitterOutputType(name));
        else {
            node.outputs ||= [];
            node.outputs.push({ name, type: mediaSplitterOutputType(name), links: null });
        }
        changed = true;
    }

    const managed = [];
    const unmanaged = [];
    for (const output of node.outputs || []) {
        if (!mediaSplitterGroupForOutput(output?.name)) {
            unmanaged.push(output);
            continue;
        }
        if (!desired.has(output.name)) continue;
        output.type = mediaSplitterOutputType(output.name);
        const label = mediaSplitterOutputLabel(output.name);
        setLocalizedSlotLabel(output, label);
        output.display_name = label;
        managed.push(output);
    }
    managed.sort((a, b) => desiredOrder.get(a.name) - desiredOrder.get(b.name));
    const sorted = [...managed, ...unmanaged];
    const orderChanged = sorted.length !== (node.outputs || []).length
        || sorted.some((output, index) => output !== node.outputs[index]);
    if (changed || orderChanged) {
        node.outputs ||= [];
        node.outputs.splice(0, node.outputs.length, ...sorted);
        updateMediaSplitterOutputLinkTargets(node);
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        node.graph?.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
        return true;
    }
    return false;
}

function mediaSplitterSignature(node) {
    return MEDIA_SPLITTER_GROUPS.map((group) => mediaSplitterCount(node, group)).join(":");
}

function updateMediaSplitterWidgets(node, options = {}) {
    if (!node || node.__h3MediaSplitterUpdating) return false;
    node.__h3MediaSplitterUpdating = true;
    try {
        const signature = mediaSplitterSignature(node);
        if (!options.force && node.__h3MediaSplitterSignature === signature) return false;
        node.__h3MediaSplitterSignature = signature;
        const changed = rebuildMediaSplitterOutputs(node, desiredMediaSplitterOutputNames(node));
        localizeNodeInstance(node);
        refreshVueNodeWidgets(node);
        if (changed) {
            resizeMediaSplitterToContent(node);
            repairNodeLayout(node);
        }
        return changed;
    } finally {
        node.__h3MediaSplitterUpdating = false;
    }
}

function mediaReferenceMode(node) {
    return isImageNode(node) || isReferenceMode(node) || isContextSegmentsNode(node) || isSelectedVideoContextNode(node);
}

// Context Segments uses the same media-mention editor as reference mode, but
// remains a separate execution mode and does not inherit reference-only UI.
function canUseMediaMentions(node) {
    return isImageNode(node) || isReferenceMode(node) || isContextSegmentsNode(node) || isSelectedVideoContextNode(node);
}

function isSegmentMode(node) {
    return canonicalOption("mode", getWidgetValue(node, "mode", MODE_IMAGE)) === MODE_SEGMENTS;
}

function isCustomResolution(node) {
    return canonicalOption("resolution", getWidgetValue(node, "resolution", "480P")) === RESOLUTION_CUSTOM;
}

function isAdvancedEnabled(node) {
    return asBoolean(getWidgetValue(node, "advanced", false));
}

function referenceMentionMode(node) {
    const value = canonicalOption("reference_mention_mode", getWidgetValue(node, "reference_mention_mode", "index"));
    return value === "index" ? "index" : "filename";
}

function ensureLinks(node) {
    node.properties ||= {};
    if (!Array.isArray(node.properties[LINKS_PROP])) {
        node.properties[LINKS_PROP] = [];
    }
    return node.properties[LINKS_PROP];
}

function isSameNode(left, right) {
    if (!left || !right) return false;
    if (left === right) return true;
    const leftId = Number(left.id);
    const rightId = Number(right.id);
    return Number.isFinite(leftId) && Number.isFinite(rightId) && leftId === rightId;
}

function resequence(node) {
    const counts = { image: 0, video: 0, audio: 0 };
    ensureLinks(node).forEach((link) => {
        const mediaType = String(link.media_type || "image").toLowerCase();
        const sequenceType = Object.hasOwn(counts, mediaType) ? mediaType : "image";
        counts[sequenceType] += 1;
        link.order = counts[sequenceType];
    });
}

function normalizeLinks(node, removeMissing = true) {
    const links = ensureLinks(node);
    const normalized = [];
    const seen = new Set();
    for (const link of links) {
        const sourceId = Number(link?.source_id);
        const sourceSlot = Number(link?.source_slot) || 0;
        const mediaType = String(link?.media_type || "image").toLowerCase();
        if (!Number.isFinite(sourceId) || !["image", "video", "audio"].includes(mediaType)) continue;
        if (Number.isFinite(Number(node?.id)) && sourceId === Number(node.id)) continue;
        const key = `${sourceId}:${sourceSlot}:${mediaType}`;
        if (seen.has(key)) continue;
        const canResolveSource = typeof app.graph?.getNodeById === "function";
        const source = canResolveSource ? app.graph.getNodeById(sourceId) : null;
        if (removeMissing && canResolveSource && !source) continue;
        seen.add(key);
        normalized.push({ ...link, source_id: sourceId, source_slot: sourceSlot, media_type: mediaType });
    }
    const changed = normalized.length !== links.length || normalized.some((link, index) => {
        const previous = links[index];
        return !previous
            || Number(previous.source_id) !== link.source_id
            || Number(previous.source_slot) !== link.source_slot
            || String(previous.media_type || "image").toLowerCase() !== link.media_type;
    });
    if (changed) node.properties[LINKS_PROP] = normalized;
    else if (links.some((link) => !Number.isFinite(Number(link?.order)))) node.properties[LINKS_PROP] = normalized;
    resequence(node);
    return ensureLinks(node);
}

function getSlotType(slot) {
    return String(slot?.type || slot?.datatype || slot?.label || "").toUpperCase();
}

function getMediaType(sourceType, sourceNode = null) {
    const type = String(sourceType || "").toUpperCase();
    if (type.includes("AUDIO")) return "audio";
    if (type.includes("VIDEO")) return "video";
    if (type.includes("IMAGE")) return "image";
    const name = String(sourceNode?.comfyClass || sourceNode?.type || "").toLowerCase();
    if (name.includes("audio")) return "audio";
    if (name.includes("video")) return "video";
    return "image";
}

function mediaLimits(node) {
    if (isImageNode(node)) return { image: IMAGE_MAX_REFERENCES, video: 0, audio: 0, total: IMAGE_MAX_REFERENCES };
    if (isContextSegmentsNode(node)) {
        // The context node owns one media library for the full sequence. Each
        // prompt block selects its own H3-sized subset, so the library scales
        // with the maximum thirty blocks instead of the single-shot limit.
        const digitalAudio = canonicalOption("audio_mode", getWidgetValue(node, "audio_mode", CONTEXT_AUDIO_GENERATED)) === MODE_DIGITAL_HUMAN;
        return {
            image: SEGMENT_MAX_IMAGES,
            video: SEGMENT_MAX_VIDEOS,
            audio: digitalAudio ? 1 : SEGMENT_MAX_AUDIOS,
            total: SEGMENT_MAX_MEDIA,
        };
    }
    if (isSelectedVideoContextNode(node)) {
        return { image: MAX_IMAGES, video: MAX_VIDEOS, audio: MAX_AUDIOS, total: MAX_MEDIA };
    }
    if (canonicalOption("mode", getWidgetValue(node, "mode", MODE_IMAGE)) === MODE_DIGITAL_HUMAN) {
        return { image: MAX_IMAGES, video: MAX_VIDEOS, audio: 1, total: MAX_MEDIA };
    }
    if (!isReferenceMode(node)) {
        return { image: MAX_IMAGES, video: MAX_VIDEOS, audio: MAX_AUDIOS, total: MAX_MEDIA };
    }
    return { image: 9, video: 3, audio: 3, total: MAX_MEDIA };
}

function transportMediaLimit(node) {
    if (isImageNode(node)) return IMAGE_MAX_REFERENCES;
    return isContextSegmentsNode(node) ? SEGMENT_MAX_MEDIA : MAX_MEDIA;
}

function hasVirtualMediaLinks(node) {
    return isTarget(node) && normalizeLinks(node).length > 0;
}

function canCreateMediaLoaderFor(node) {
    return isTarget(node) && !hasVirtualMediaLinks(node) && !getNativeMediaBridgeLink(node);
}

function canAccept(node, mediaType) {
    if (isMediaLoaderAdvanced(node)) {
        // The advanced loader has no per-type budget: it is a library, and the
        // downstream node applies the H3 single-shot limit when it consumes the
        // bundle. Only the transport socket count is finite.
        if (getNativeMediaBridgeLink(node)) return false;
        return normalizeLinks(node).length < MEDIA_LOADER_ADVANCED_MAX_LINKS;
    }
    if (!isTarget(node) || getNativeMediaBridgeLink(node)) return false;
    const limits = mediaLimits(node);
    if (!limits[mediaType]) return false;
    const links = ensureLinks(node);
    if (links.length >= limits.total) return false;
    const count = links.filter((link) => String(link.media_type || "image") === mediaType).length;
    return count < limits[mediaType];
}

function pruneLinksForMode(node) {
    const limits = mediaLimits(node);
    const counts = { image: 0, video: 0, audio: 0 };
    const kept = [];
    for (const link of ensureLinks(node)) {
        const type = String(link.media_type || "image");
        if (!limits[type] || counts[type] >= limits[type] || kept.length >= limits.total) continue;
        counts[type] += 1;
        kept.push(link);
    }
    node.properties[LINKS_PROP] = kept;
    resequence(node);
}

function getMediaInputIndex(node) {
    return node?.inputs?.findIndex((input) => String(input?.name || "") === "media") ?? -1;
}

function getConnectionPosition(node, isInput, slotIndex) {
    const normalize = (point) => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1])
        ? [point[0], point[1]]
        : null;
    const modern = isInput
        ? normalize(node?.getInputPos?.(slotIndex))
        : normalize(node?.getOutputPos?.(slotIndex));
    if (modern) return modern;
    const out = [0, 0];
    try {
        if (typeof node?.getConnectionPos === "function") {
            const legacy = normalize(node.getConnectionPos(isInput, slotIndex, out)) || normalize(out);
            if (legacy) return legacy;
        }
    } catch {
        // Fall through to stable LiteGraph geometry.
    }
    const slot = 40 + Math.max(0, slotIndex) * 20;
    return isInput
        ? [Number(node?.pos?.[0] || 0), Number(node?.pos?.[1] || 0) + slot]
        : [Number(node?.pos?.[0] || 0) + Number(node?.size?.[0] || 160), Number(node?.pos?.[1] || 0) + slot];
}

function getMediaDot(node) {
    const index = getMediaInputIndex(node);
    if (index < 0) return null;
    const point = getConnectionPosition(node, true, index);
    return { x: point[0], y: point[1] };
}

function graphPosition(canvas, event) {
    try {
        canvas.adjustMouseEvent?.(event);
    } catch {
        // Older LiteGraph builds do not expose adjustMouseEvent.
    }
    if (Array.isArray(canvas?.graph_mouse)) return [canvas.graph_mouse[0], canvas.graph_mouse[1]];
    if (Number.isFinite(event?.canvasX) && Number.isFinite(event?.canvasY)) return [event.canvasX, event.canvasY];
    const rect = canvas?.canvas?.getBoundingClientRect?.();
    const scale = canvas?.ds?.scale || 1;
    const offset = canvas?.ds?.offset || [0, 0];
    if (rect && Number.isFinite(event?.clientX) && Number.isFinite(event?.clientY)) {
        return [(event.clientX - rect.left) / scale - offset[0], (event.clientY - rect.top) / scale - offset[1]];
    }
    return [0, 0];
}

function pointerGraphPosition(canvas, event) {
    if (Number.isFinite(event?.canvasX) && Number.isFinite(event?.canvasY)) return [event.canvasX, event.canvasY];
    const rect = canvas?.canvas?.getBoundingClientRect?.();
    if (rect && Number.isFinite(event?.clientX) && Number.isFinite(event?.clientY)) {
        const scale = canvas?.ds?.scale || 1;
        const offset = canvas?.ds?.offset || [0, 0];
        return [(event.clientX - rect.left) / scale - offset[0], (event.clientY - rect.top) / scale - offset[1]];
    }
    return graphPosition(canvas, event);
}

function clientPosition(canvas, point) {
    const rect = canvas?.canvas?.getBoundingClientRect?.();
    if (!rect) return null;
    const scale = canvas?.ds?.scale || 1;
    const offset = canvas?.ds?.offset || [0, 0];
    return { x: rect.left + (point[0] + offset[0]) * scale, y: rect.top + (point[1] + offset[1]) * scale };
}

function connectingOutput(canvas) {
    const node = canvas?.connecting_node || canvas?.connectingNode;
    if (!node) return null;
    const raw = canvas.connecting_output ?? canvas.connecting_slot ?? canvas.connecting_output_slot;
    if (raw == null && canvas.connecting_input) return null;
    const index = typeof raw === "number" ? raw : Number(raw?.slot_index ?? raw?.slot ?? 0);
    const output = node.outputs?.[Number.isFinite(index) ? index : 0] || raw || {};
    return {
        sourceNode: node,
        sourceSlot: Number.isFinite(index) ? index : 0,
        sourceType: getSlotType(output),
    };
}

function connectingInput(canvas) {
    const node = canvas?.connecting_node || canvas?.connectingNode;
    const input = canvas?.connecting_input || canvas?.connectingInput;
    if (!node || !input || !isMediaConsumer(node)) return null;
    const index = typeof input === "number" ? input : node.inputs?.indexOf(input);
    const slot = node.inputs?.[Number.isFinite(index) ? index : -1];
    if (String(slot?.name || input?.name || "") !== "media") return null;
    return { targetNode: node };
}

function clearConnecting(canvas) {
    canvas.connecting_node = null;
    canvas.connecting_output = null;
    canvas.connecting_slot = null;
    canvas.connecting_pos = null;
    canvas.connecting_input = null;
}

function addVirtualLink(targetNode, sourceNode, sourceSlot, sourceType, mediaType = null) {
    if (!targetNode || !sourceNode || isSameNode(targetNode, sourceNode)) return false;
    if (isMediaBridgeOutput(sourceNode, sourceSlot, sourceType) || getNativeMediaBridgeLink(targetNode)) return false;
    const sourceId = Number(sourceNode.id);
    if (!Number.isFinite(sourceId)) return false;
    mediaType ||= getMediaType(sourceType, sourceNode);
    if (!canAccept(targetNode, mediaType)) return false;
    const links = ensureLinks(targetNode);
    const exists = links.some((link) => Number(link.source_id) === sourceId && Number(link.source_slot) === Number(sourceSlot));
    if (exists) return false;
    links.push({
        source_id: sourceId,
        source_slot: Number(sourceSlot) || 0,
        source_type: sourceType || "*",
        media_type: mediaType,
        order: links.length + 1,
    });
    resequence(targetNode);
    // The advanced loader keeps its mixed file/wired order in a separate
    // property, so a new wire has to be appended there as well.
    if (isMediaLoaderAdvanced(targetNode)) {
        mediaLoaderAppendWiredItem(targetNode, sourceId, sourceSlot, mediaType);
        mediaLoaderRender(targetNode);
    }
    targetNode.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
    requestMentionPreviewRefresh();
    return true;
}

function removeVirtualLink(node, index) {
    const links = ensureLinks(node);
    if (index < 0 || index >= links.length) return false;
    const [removed] = links.splice(index, 1);
    resequence(node);
    if (isMediaLoaderAdvanced(node) && removed) {
        mediaLoaderDropWiredItem(node, removed.source_id, removed.source_slot);
        mediaLoaderRender(node);
    }
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
    requestMentionPreviewRefresh();
    return true;
}

function mediaLoaderDropWiredItem(node, sourceId, sourceSlot) {
    const order = mediaLoaderReadOrder(node);
    let changed = false;
    for (const group of MEDIA_LOADER_GROUPS) {
        const items = order[group.type] || [];
        const next = items.filter((item) => !(item.kind === "wired"
            && Number(item.sourceId) === Number(sourceId)
            && Number(item.sourceSlot) === (Number(sourceSlot) || 0)));
        if (next.length === items.length) continue;
        order[group.type] = next;
        changed = true;
    }
    if (changed) mediaLoaderWriteOrder(node, order);
    return changed;
}

function getNativeGraphLink(graph, linkId) {
    if (!graph || linkId == null) return null;
    const normalizedId = typeof linkId === "string" ? linkId.trim() : linkId;
    if (normalizedId === "") return null;
    const numericId = Number(normalizedId);
    const candidates = [normalizedId, String(normalizedId)];
    if (Number.isFinite(numericId)) candidates.push(numericId);
    for (const links of [graph.links, graph._links]) {
        if (!links) continue;
        if (typeof links.get === "function") {
            for (const candidate of candidates) {
                const link = links.get(candidate);
                if (link) return link;
            }
        }
        for (const candidate of candidates) {
            const link = links[candidate];
            if (link) return link;
        }
    }
    return null;
}

function setNativeLinkTargetSlot(link, index) {
    if (!link || !Number.isFinite(Number(index))) return false;
    const next = Number(index);
    let changed = Number(link.target_slot) !== next;
    link.target_slot = next;
    // A few LiteGraph/ComfyUI builds expose the camel-case alias as well.
    if ("targetSlot" in link) {
        changed = changed || Number(link.targetSlot) !== next;
        link.targetSlot = next;
    }
    return changed;
}

function nodeInputDefinition(node, name) {
    const nodeData = node?.constructor?.nodeData || node?.nodeData;
    if (!nodeData || !name) return null;
    for (const section of [nodeData.input?.required, nodeData.input?.optional]) {
        if (section && Object.prototype.hasOwnProperty.call(section, name)) return section[name];
    }
    return null;
}

function nodeInputTypeFromDefinition(definition) {
    if (Array.isArray(definition)) {
        const rawType = definition[0];
        return Array.isArray(rawType) ? "COMBO" : String(rawType || "");
    }
    if (definition && typeof definition === "object") {
        const rawType = definition.type;
        return Array.isArray(rawType) ? "COMBO" : String(rawType || "");
    }
    return "";
}

function restoreWidgetInputContracts(node) {
    if (!node || !Array.isArray(node.inputs)) return false;
    let changed = false;
    for (const input of node.inputs) {
        const definition = nodeInputDefinition(node, String(input?.name || ""));
        const expectedType = nodeInputTypeFromDefinition(definition);
        if (!input || !expectedType) continue;
        // ComfyUI's Vue/LiteGraph frontend can leave a widget-backed socket
        // with a stale type after widgets are hidden/shown or reconstructed
        // while switching workflow tabs. The green socket is still rendered,
        // but the core rejects a connection before onConnectInput runs when
        // this type no longer matches the backend contract.
        if (String(input.type || "") !== expectedType) {
            input.type = expectedType;
            changed = true;
        }
        if (input.widget && !input.widget.name) {
            input.widget.name = input.name;
            changed = true;
        }
    }
    if (changed) {
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        node.graph?.setDirtyCanvas?.(true, true);
        if (app.graph === node.graph) app.graph.setDirtyCanvas?.(true, true);
    }
    return changed;
}

function reindexNativeInputLinks(node) {
    // Never fall back to the active graph here. A delayed restore callback can
    // outlive a node when the user switches workflow tabs; touching the new
    // active graph with the old node's link ids could corrupt an unrelated
    // workflow. Native links belong to the node's own graph only.
    const graph = node?.graph;
    if (!node || !graph || !Array.isArray(node.inputs)) return false;

    let changed = false;

    // The link object stores a numeric target slot, while the node owns the
    // authoritative input array. Dynamic transport sockets and frontend
    // widget reconstruction can change that numeric index during restore, so
    // repair every link that is currently attached to an input. This is safe
    // for ordinary data sockets too: it only makes the link point to the
    // input object that already owns the same link id.
    node.inputs.forEach((input, index) => {
        if (input?.link == null) return;
        const link = getNativeGraphLink(graph, input.link);
        if (link) changed = setNativeLinkTargetSlot(link, index) || changed;
    });

    if (changed) {
        node.setDirtyCanvas?.(true, true);
        graph.setDirtyCanvas?.(true, true);
        if (app.graph === graph) app.graph.setDirtyCanvas?.(true, true);
    }
    return changed;
}

function scheduleNativeInputLinkReindex(node) {
    if (!node) return;
    const run = () => reindexNativeInputLinks(node);
    if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => requestAnimationFrame(run));
    } else {
        setTimeout(run, 0);
    }
}

function getNativeMediaBridgeLink(node) {
    if (!isTarget(node)) return null;
    const inputIndex = getMediaInputIndex(node);
    const input = inputIndex >= 0 ? node.inputs?.[inputIndex] : null;
    if (input?.link == null) return null;
    const graph = node.graph || app.graph;
    const link = getNativeGraphLink(graph, input.link);
    if (!link) return null;
    const sourceId = link.origin_id ?? link.originId ?? link.from_id ?? link.fromId;
    const sourceNode = link.origin_node || link.originNode || link.fromNode || link.sourceNode
        || graph?.getNodeById?.(Number(sourceId));
    if (!sourceNode) return null;
    const resolvedSourceId = sourceId ?? sourceNode.id;
    if (resolvedSourceId == null) return null;
    const rawSourceSlot = link.origin_slot ?? link.originSlot ?? link.from_slot ?? link.fromSlot ?? 0;
    const parsedSourceSlot = Number(rawSourceSlot);
    const sourceSlot = Number.isFinite(parsedSourceSlot) ? parsedSourceSlot : 0;
    const sourceOutput = sourceNode?.outputs?.[sourceSlot] || {};
    const sourceType = link.type ?? link.origin_type ?? link.originType ?? sourceOutput.type ?? "";
    if (!isMediaBridgeOutput(sourceNode, sourceSlot, sourceType)) return null;
    return {
        source_id: resolvedSourceId,
        source_slot: sourceSlot,
    };
}

function getMediaBridgeLink(node) {
    return getNativeMediaBridgeLink(node);
}

function enforceMediaInputExclusivity(node) {
    if (!isTarget(node) || !getNativeMediaBridgeLink(node)) return false;
    const links = ensureLinks(node);
    if (!links.length) return false;
    node.properties[LINKS_PROP] = [];
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
    requestMentionPreviewRefresh();
    return true;
}

function connectionSource(output, originNode, originSlot = 0) {
    const sourceNode = originNode && typeof originNode === "object"
        ? originNode
        : output?.node || output?.origin_node || output?.originNode || null;
    const parsedSlot = Number(originSlot ?? output?.slot_index ?? output?.slot ?? 0);
    return {
        node: sourceNode,
        slot: Number.isFinite(parsedSlot) ? parsedSlot : 0,
        type: getSlotType(output),
    };
}

function rejectsMixedMediaConnection(targetNode, inputIndex, output, originNode, originSlot) {
    const input = targetNode?.inputs?.[Number(inputIndex)];
    if (!isMediaConsumer(targetNode) || String(input?.name || "") !== "media") return false;
    const source = connectionSource(output, originNode, originSlot);
    if (!source.node) return false;
    if (isMediaLoaderAdvanced(targetNode)) {
        // No chaining: a bundle output must not feed this library. Refusing the
        // connection (instead of accepting then erroring) makes the wire simply
        // snap back, which is the behaviour asked for.
        return isMediaBridgeOutput(source.node, source.slot, source.type);
    }
    // Unchanged for the H3 nodes: a media_bundle wired into Media is the normal
    // single-bridge path and only conflicts with an existing virtual library.
    if (isMediaBridgeOutput(source.node, source.slot, source.type)) return hasVirtualMediaLinks(targetNode);
    return Boolean(getNativeMediaBridgeLink(targetNode));
}

function convertNativeMediaConnection(targetNode, inputIndex, linkInfo = null) {
    if (!isMediaConsumer(targetNode) || targetNode.__h3VirtualWireClearing) return false;
    const input = targetNode.inputs?.[inputIndex];
    if (!input || !/^media(?:_\d+)?$/i.test(String(input.name || ""))) return false;

    const graph = targetNode.graph || app.graph;
    const linkId = input.link ?? linkInfo?.id ?? linkInfo?.link_id ?? linkInfo?.linkId;
    const nativeLink = getNativeGraphLink(graph, linkId) || linkInfo;
    if (!nativeLink) return false;

    const directSourceCandidate = nativeLink.origin_node || nativeLink.originNode
        || nativeLink.fromNode || nativeLink.sourceNode;
    const directSource = directSourceCandidate && typeof directSourceCandidate === "object"
        ? directSourceCandidate
        : null;
    const sourceId = nativeLink.origin_id ?? nativeLink.originId
        ?? nativeLink.from_id ?? nativeLink.fromId
        ?? (directSourceCandidate && typeof directSourceCandidate !== "object" ? directSourceCandidate : directSource?.id);
    const sourceNode = directSource || graph?.getNodeById?.(Number(sourceId));
    if (!sourceNode || isSameNode(targetNode, sourceNode)) return false;

    const rawSourceSlot = nativeLink.origin_slot ?? nativeLink.originSlot
        ?? nativeLink.from_slot ?? nativeLink.fromSlot ?? nativeLink.from?.slot ?? 0;
    const parsedSourceSlot = Number(rawSourceSlot);
    const sourceSlot = Number.isFinite(parsedSourceSlot) ? parsedSourceSlot : 0;
    const output = sourceNode.outputs?.[sourceSlot] || {};
    const sourceType = getSlotType(output)
        || String(nativeLink.type || nativeLink.origin_type || nativeLink.originType || "*").toUpperCase();
    if (isMediaBridgeOutput(sourceNode, sourceSlot, sourceType)) return false;

    const added = addVirtualLink(targetNode, sourceNode, sourceSlot, sourceType);
    targetNode.__h3VirtualWireClearing = true;
    try {
        if (targetNode.inputs?.[inputIndex]?.link != null && typeof targetNode.disconnectInput === "function") {
            targetNode.disconnectInput(inputIndex);
        } else if (linkId != null && typeof graph?.removeLink === "function") {
            graph.removeLink(linkId);
        }
        if (targetNode.inputs?.[inputIndex]) targetNode.inputs[inputIndex].link = null;
    } finally {
        targetNode.__h3VirtualWireClearing = false;
    }

    targetNode.setDirtyCanvas?.(true, true);
    graph?.setDirtyCanvas?.(true, true);
    requestMentionPreviewRefresh();
    return added;
}

function scheduleNativeMediaConnectionConversion(targetNode, inputIndex, linkInfo = null) {
    setTimeout(() => convertNativeMediaConnection(targetNode, inputIndex, linkInfo), 0);
    if (!linkInfo) setTimeout(() => convertNativeMediaConnection(targetNode, inputIndex), 50);
}

function cubicPoint(start, end, t) {
    const cp1 = [start[0] + 80, start[1]];
    const cp2 = [end[0] - 80, end[1]];
    const mt = 1 - t;
    return [
        mt * mt * mt * start[0] + 3 * mt * mt * t * cp1[0] + 3 * mt * t * t * cp2[0] + t * t * t * end[0],
        mt * mt * mt * start[1] + 3 * mt * mt * t * cp1[1] + 3 * mt * t * t * cp2[1] + t * t * t * end[1],
    ];
}

function linkGeometry(targetNode, link) {
    const sourceNode = targetNode.graph?.getNodeById?.(Number(link.source_id));
    const dot = getMediaDot(targetNode);
    if (!sourceNode || !dot) return null;
    const source = getConnectionPosition(sourceNode, false, Number(link.source_slot) || 0);
    const target = [dot.x, dot.y];
    return { sourceNode, source, target, mid: cubicPoint(source, target, 0.5) };
}

function getComfyLinkTypeColor(type) {
    const colors = globalThis.LGraphCanvas?.link_type_colors || {};
    const raw = String(type || "");
    const candidates = [raw, raw.toUpperCase(), raw.toLowerCase()].filter(Boolean);
    for (const candidate of candidates) {
        if (colors[candidate]) return colors[candidate];
    }
    return "";
}

function getComfyDefaultLinkColor(canvas) {
    return canvas?.default_link_color || globalThis.LiteGraph?.LINK_COLOR || COMFY_NATIVE_LINK_COLOR;
}

function linkColor(canvas, targetNode, sourceNode, link) {
    if (linkHighlighted(canvas, targetNode, sourceNode)) return "#FFF";
    const typedColor = getComfyLinkTypeColor(link?.source_type);
    if (typedColor) return typedColor;
    return String(link?.media_type || "image") === "image" ? COLOR_IMAGE : getComfyDefaultLinkColor(canvas);
}

function linkHighlighted(canvas, targetNode, sourceNode) {
    return Boolean(
        targetNode?.selected || sourceNode?.selected ||
        canvas?.selectedItems?.has?.(targetNode) || canvas?.selectedItems?.has?.(sourceNode) ||
        canvas?.selected_nodes?.[targetNode?.id] || canvas?.selected_nodes?.[sourceNode?.id]
    );
}

function hitTestLinks(graph, x, y) {
    let best = null;
    for (const targetNode of graph?._nodes || []) {
        if (!isMediaConsumer(targetNode)) continue;
        const links = ensureLinks(targetNode);
        links.forEach((link, index) => {
            const geometry = linkGeometry(targetNode, link);
            if (!geometry) return;
            const distance = Math.hypot(x - geometry.mid[0], y - geometry.mid[1]);
            if (distance <= 18 && (!best || distance < best.distance)) best = { targetNode, index, point: geometry.mid, distance };
        });
    }
    return best;
}

function closeContextMenuCompat(menu) {
    menu?.close?.();
    menu?.remove?.();
    globalThis.LiteGraph?.ContextMenu?.closeAllContextMenus?.(globalThis.window);
    if (typeof document !== "undefined") {
        document.querySelectorAll(".litecontextmenu").forEach((element) => element.remove());
    }
}

function closeLinkMenu() {
    linkMenu?.close?.();
    linkMenu?.remove?.();
    linkMenu = null;
}

function openLinkMenu(canvas, hit, event) {
    closeLinkMenu();
    const anchor = clientPosition(canvas, hit.point) || { x: event?.clientX || 0, y: event?.clientY || 0 };
    const menuEvent = typeof PointerEvent === "function"
        ? new PointerEvent("pointerdown", { clientX: anchor.x + 8, clientY: anchor.y + 8, bubbles: true, cancelable: true })
        : new MouseEvent("mousedown", { clientX: anchor.x + 8, clientY: anchor.y + 8, bubbles: true, cancelable: true });
    let menuInstance = null;
    const remove = () => {
        removeVirtualLink(hit.targetNode, hit.index);
        closeContextMenuCompat(menuInstance);
        if (linkMenu === menuInstance) linkMenu = null;
    };
    if (globalThis.LiteGraph?.ContextMenu) {
        menuInstance = new globalThis.LiteGraph.ContextMenu([
            { content: TEXT.deleteLink, callback: remove },
        ], { event: menuEvent });
        linkMenu = menuInstance;
    }
}

function openCreateMenu(canvas, targetNode, event, allowedTypes) {
    if (!targetNode) return;
    closeContextMenuCompat(createMenu);
    createMenu = null;
    releaseCreateMenuLinkHold?.();
    releaseCreateMenuLinkHold = null;
    const [x, y] = Number.isFinite(event?.canvasX) && Number.isFinite(event?.canvasY)
        ? [event.canvasX, event.canvasY]
        : graphPosition(canvas, event);
    const anchor = clientPosition(canvas, [x, y]) || { x: event?.clientX || 0, y: event?.clientY || 0 };
    const menuEvent = typeof PointerEvent === "function"
        ? new PointerEvent("pointerdown", { clientX: anchor.x, clientY: anchor.y, bubbles: true, cancelable: true })
        : new MouseEvent("mousedown", { clientX: anchor.x, clientY: anchor.y, bubbles: true, cancelable: true });
    let menuInstance = null;
    const finish = () => {
        closeContextMenuCompat(menuInstance);
        if (createMenu === menuInstance) createMenu = null;
        releaseCreateMenuLinkHold?.();
        releaseCreateMenuLinkHold = null;
        deferredCreateMenuPending = false;
        setNativeSearchVisualSuppression(false);
        clearTemporaryRenderLink(canvas);
    };
    const items = [];
    items.push(...allowedTypes.filter((type) => canAccept(targetNode, type)).map((type) => ({
        content: LOADERS[type].label,
        callback: () => {
            createResourceNode(canvas, targetNode, type, [x, y]);
            finish();
        },
    })));
    if (canCreateMediaLoaderFor(targetNode)) {
        items.push({
            content: TEXT.mediaLoaderMenuTitle,
            callback: () => {
                createMediaLoaderNode(canvas, targetNode, [x, y]);
                finish();
            },
        });
        // Dragging a wire out of the H3 Media dot and releasing on empty canvas
        // is how this menu appears, so the advanced variant belongs next to the
        // plain one instead of only in the node search.
        items.push({
            content: TEXT.mediaLoaderAdvancedMenuTitle,
            callback: () => {
                createMediaLoaderNode(canvas, targetNode, [x, y], MEDIA_LOADER_ADVANCED_CLASS);
                finish();
            },
        });
    }
    if (!globalThis.LiteGraph?.ContextMenu || !items.length) {
        deferredCreateMenuPending = false;
        setNativeSearchVisualSuppression(false);
        clearTemporaryRenderLink(canvas);
        return;
    }
    releaseCreateMenuLinkHold = holdDroppedLinkForMenu(canvas, { canvasX: x, canvasY: y });
    setNativeSearchVisualSuppression(true);
    menuInstance = new globalThis.LiteGraph.ContextMenu(items, { event: menuEvent });
    createMenu = menuInstance;
    menuInstance.controller?.signal?.addEventListener?.("abort", () => {
        if (createMenu === menuInstance) createMenu = null;
        releaseCreateMenuLinkHold?.();
        releaseCreateMenuLinkHold = null;
        deferredCreateMenuPending = false;
        setNativeSearchVisualSuppression(false);
        clearTemporaryRenderLink(canvas);
    }, { once: true });
}

function alignNodeOutputToDrop(node, slot, position) {
    if (!node || slot < 0 || !Number.isFinite(position?.[0]) || !Number.isFinite(position?.[1])) return false;
    const current = node.pos || [0, 0];
    const connection = getConnectionPosition(node, false, slot);
    if (!Number.isFinite(connection?.[0]) || !Number.isFinite(connection?.[1])) return false;
    node.pos = [current[0] + position[0] - connection[0], current[1] + position[1] - connection[1]];
    node.setDirtyCanvas?.(true, true);
    return true;
}

function createResourceNode(canvas, targetNode, mediaType, position) {
    const spec = LOADERS[mediaType];
    const graph = canvas?.graph || app.graph;
    const LiteGraph = globalThis.LiteGraph;
    if (!spec || !graph || !LiteGraph?.createNode) return false;
    const node = LiteGraph.createNode(spec.classType);
    if (!node) return false;
    node.pos = [position[0], position[1]];
    graph.add(node);
    const slot = node.outputs?.findIndex((output) => getMediaType(getSlotType(output), node) === mediaType) ?? 0;
    alignNodeOutputToDrop(node, slot, position);
    if (isVueNodesMode() && typeof requestAnimationFrame === "function") {
        const placedPosition = [Number(node.pos?.[0]) || 0, Number(node.pos?.[1]) || 0];
        requestAnimationFrame(() => {
            const stillAtPlacedPosition = Math.abs((Number(node.pos?.[0]) || 0) - placedPosition[0]) < 0.5
                && Math.abs((Number(node.pos?.[1]) || 0) - placedPosition[1]) < 0.5;
            if (stillAtPlacedPosition) alignNodeOutputToDrop(node, slot, position);
        });
    }
    const output = node.outputs?.[slot] || {};
    addVirtualLink(targetNode, node, slot, getSlotType(output) || mediaType.toUpperCase(), mediaType);
    graph.setDirtyCanvas?.(true, true);
    return true;
}

function createMediaLoaderNode(canvas, targetNode, position, classType = MEDIA_LOADER_CLASS) {
    if (!canCreateMediaLoaderFor(targetNode)) return false;
    const graph = canvas?.graph || app.graph;
    const LiteGraph = globalThis.LiteGraph;
    if (!graph || !LiteGraph?.createNode) return false;
    const node = LiteGraph.createNode(classType);
    if (!node) return false;
    node.pos = [position[0], position[1]];
    graph.add(node);
    const outputSlot = node.outputs?.findIndex((output, index) => isMediaBridgeOutput(node, index, getSlotType(output))) ?? -1;
    const inputSlot = getMediaInputIndex(targetNode);
    if (outputSlot < 0 || inputSlot < 0) {
        graph.remove?.(node);
        return false;
    }
    alignNodeOutputToDrop(node, outputSlot, position);
    const connected = node.connect?.(outputSlot, targetNode, inputSlot);
    if (!connected) {
        graph.remove?.(node);
        return false;
    }
    graph.setDirtyCanvas?.(true, true);
    return true;
}

function getSlotIndex(slots, rawSlot) {
    if (typeof rawSlot === "number") return slots?.[rawSlot] ? rawSlot : -1;
    for (const key of ["slot_index", "slot", "index"]) {
        const value = rawSlot?.[key];
        if (typeof value === "number" && slots?.[value]) return value;
    }
    if (Array.isArray(slots) && rawSlot) {
        const direct = slots.indexOf(rawSlot);
        if (direct >= 0) return direct;
        const name = typeof rawSlot === "string" ? rawSlot : rawSlot?.name;
        if (name) return slots.findIndex((slot) => slot?.name === name);
    }
    return -1;
}

function getPendingConnectorLink(canvas) {
    const link = canvas?.linkConnector?.renderLinks?.at?.(0);
    if (!link) return null;
    const endpointNode = link.node || link.fromNode || link.originNode || link.sourceNode || link.toNode || link.targetNode
        || link.inputNode || link.outputNode;
    const endpointSlot = link.fromSlot ?? link.slot ?? link.output ?? link.input ?? link.toSlot ?? {};
    const toType = String(link.toType || link.targetType || link.targetSlotType || "").toLowerCase();
    let direction = toType.includes("output") ? "from_input" : "from_output";
    const inputIndex = getSlotIndex(endpointNode?.inputs, endpointSlot);
    const outputIndex = getSlotIndex(endpointNode?.outputs, endpointSlot);
    if (inputIndex >= 0 && outputIndex < 0) direction = "from_input";
    if (outputIndex >= 0 && inputIndex < 0) direction = "from_output";
    if (direction === "from_input") {
        const input = endpointNode?.inputs?.[inputIndex] || endpointSlot;
        if (!isMediaConsumer(endpointNode) || String(input?.name || "") !== "media") return null;
        return { direction, targetNode: endpointNode, targetSlot: inputIndex };
    }
    const output = endpointNode?.outputs?.[outputIndex] || endpointSlot || {};
    return {
        direction,
        sourceNode: endpointNode,
        sourceSlot: Math.max(0, outputIndex),
        sourceType: getSlotType(output),
    };
}

function nodeAtGraphPoint(canvas, x, y, ignoredNode = null) {
    const nodes = canvas?.graph?._nodes || app.graph?._nodes || [];
    for (let index = nodes.length - 1; index >= 0; index -= 1) {
        const node = nodes[index];
        if (!node || node === ignoredNode) continue;
        const pos = node.pos || [0, 0];
        const size = node.size || node.computeSize?.() || [0, 0];
        if (x >= pos[0] && y >= pos[1] && x <= pos[0] + Number(size[0] || 0) && y <= pos[1] + Number(size[1] || 0)) return node;
    }
    return null;
}

function findNativeSearchContainer() {
    const active = document.activeElement;
    const activeRoot = active?.closest?.("[role='search'], .node-search-box-dialog-mask, .invisible-dialog-root, .p-dialog, [data-pc-name='dialog']");
    return document.querySelector(".node-search-box-dialog-mask .comfy-vue-node-search-container")
        || document.querySelector(".invisible-dialog-root .comfy-vue-node-search-container")
        || document.querySelector(".comfy-vue-node-search-container")
        || activeRoot
        || document.querySelector("[role='search']");
}

function findNativeSearchInput(container) {
    const active = document.activeElement;
    if (active?.tagName === "INPUT" && (!container || container.contains(active))) return active;
    return container?.querySelector?.('input[id^="comfy-vue-node-search-box-input-"]')
        || container?.querySelector?.(".comfy-vue-node-search-box input")
        || container?.querySelector?.("input")
        || document.querySelector('input[id^="comfy-vue-node-search-box-input-"]');
}

function setNativeSearchVisualSuppression(enabled) {
    const className = "minimax-h3-easy-hide-native-search";
    if (enabled) {
        if (!nativeSearchSuppressStyle) {
            nativeSearchSuppressStyle = document.createElement("style");
            nativeSearchSuppressStyle.textContent = `
body.${className} .node-search-box-dialog-mask,
body.${className} .p-dialog-mask:has(.comfy-vue-node-search-container),
body.${className} .invisible-dialog-root:has(.comfy-vue-node-search-container),
body.${className} .comfy-vue-node-search-container {
    opacity: 0 !important;
    pointer-events: none !important;
}`;
            document.head?.appendChild(nativeSearchSuppressStyle);
        }
        document.body?.classList?.add(className);
    } else {
        document.body?.classList?.remove(className);
    }
}

function closeNativeNodeSearchSoon() {
    const close = () => {
        const container = findNativeSearchContainer();
        const input = findNativeSearchInput(container);
        if (!container && !input) return;
        const init = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true };
        input?.dispatchEvent?.(new KeyboardEvent("keydown", init));
        container?.dispatchEvent?.(new KeyboardEvent("keydown", init));
        document.dispatchEvent(new KeyboardEvent("keydown", init));
    };
    for (const delay of [0, 16, 50, 120]) setTimeout(close, delay);
}

function holdDroppedLinkForMenu(canvas, detail) {
    const events = canvas?.linkConnector?.events;
    if (!events) return null;
    const preventReset = (event) => event.preventDefault?.();
    canvas.linkConnector.state ||= {};
    if (Number.isFinite(detail?.canvasX) && Number.isFinite(detail?.canvasY)) {
        canvas.linkConnector.state.snapLinksPos = [detail.canvasX, detail.canvasY];
    }
    events.addEventListener("reset", preventReset, { once: true });
    return () => events.removeEventListener("reset", preventReset);
}

function clearTemporaryRenderLink(canvas) {
    const connector = canvas?.linkConnector;
    connector?.reset?.();
    if (Array.isArray(connector?.renderLinks)) connector.renderLinks.length = 0;
    canvas?.setDirty?.(true, true);
    (canvas?.graph || app.graph)?.setDirtyCanvas?.(true, true);
}

function shouldSuppressNativeDrop(type) {
    return type === "dropped-on-canvas"
        && (Boolean(createMenu) || deferredCreateMenuPending)
        && performance.now() < suppressNativeDropUntil;
}

function suppressNativeDrop(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    event?.stopImmediatePropagation?.();
    closeNativeNodeSearchSoon();
}

function primeInputDropSuppression(canvas) {
    const pending = getPendingConnectorLink(canvas);
    if (pending?.direction !== "from_input") return false;
    deferredCreateMenuPending = true;
    suppressNativeDropUntil = performance.now() + 1000;
    setNativeSearchVisualSuppression(true);
    closeNativeNodeSearchSoon();
    return true;
}

function getTargetInputLinkId(pending) {
    if (!pending?.targetNode) return null;
    const inputIndex = getSlotIndex(pending.targetNode.inputs, pending.targetSlot);
    return inputIndex >= 0 ? pending.targetNode.inputs?.[inputIndex]?.link ?? null : null;
}

function getVirtualLinkCount(node) {
    return isMediaConsumer(node) ? ensureLinks(node).length : 0;
}

function hasDeferredInputDropConnected(canvas, pending, before, nativeLinkCreated = false) {
    if (nativeLinkCreated) return true;
    const inputLinkId = getTargetInputLinkId(pending);
    if (inputLinkId != null && inputLinkId !== before.inputLinkId) return true;
    if (getVirtualLinkCount(pending?.targetNode) > before.virtualLinkCount) return true;
    const graphVersion = Number((canvas?.graph || app.graph)?._version) || 0;
    return graphVersion > before.graphVersion;
}

function buildInputDropDetail(canvas, event) {
    const [canvasX, canvasY] = pointerGraphPosition(canvas, event);
    return {
        clientX: event?.clientX,
        clientY: event?.clientY,
        canvasX,
        canvasY,
        shiftKey: Boolean(event?.shiftKey),
        ctrlKey: Boolean(event?.ctrlKey),
        metaKey: Boolean(event?.metaKey),
        altKey: Boolean(event?.altKey),
        pointerType: event?.pointerType,
        originalEvent: event,
        target: event?.target,
    };
}

function scheduleDeferredInputCreateMenu(canvas, event, pending, allowed) {
    if (pending?.direction !== "from_input") return false;
    const token = ++deferredCreateMenuToken;
    const detail = buildInputDropDetail(canvas, event);
    const linkSnapshot = { ...pending };
    const before = {
        inputLinkId: getTargetInputLinkId(linkSnapshot),
        virtualLinkCount: getVirtualLinkCount(linkSnapshot.targetNode),
        graphVersion: Number((canvas?.graph || app.graph)?._version) || 0,
    };

    deferredCreateMenuPending = true;
    suppressNativeDropUntil = performance.now() + 1000;
    setNativeSearchVisualSuppression(true);
    closeNativeNodeSearchSoon();
    const releaseDeferredHold = holdDroppedLinkForMenu(canvas, detail);
    const events = canvas?.linkConnector?.events;
    let settled = false;
    let nativeLinkCreated = false;

    const cleanupNativeListeners = () => {
        events?.removeEventListener?.("link-created", onNativeLinkCreated);
        events?.removeEventListener?.("after-drop-links", onAfterDropLinks);
    };
    const releaseHold = () => releaseDeferredHold?.();
    const finishConnected = () => {
        if (settled || token !== deferredCreateMenuToken) return false;
        if (!hasDeferredInputDropConnected(canvas, linkSnapshot, before, nativeLinkCreated)) return false;
        settled = true;
        deferredCreateMenuPending = false;
        cleanupNativeListeners();
        releaseHold();
        setNativeSearchVisualSuppression(false);
        clearTemporaryRenderLink(canvas);
        return true;
    };
    const onNativeLinkCreated = () => {
        nativeLinkCreated = true;
        setTimeout(() => finishConnected(), 0);
    };
    const onAfterDropLinks = () => setTimeout(() => finishConnected(), 0);
    const checkConnectedSoon = () => {
        if (settled || token !== deferredCreateMenuToken || finishConnected()) return;
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => finishConnected());
    };

    events?.addEventListener?.("link-created", onNativeLinkCreated);
    events?.addEventListener?.("after-drop-links", onAfterDropLinks);
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(checkConnectedSoon);
    setTimeout(checkConnectedSoon, 16);
    setTimeout(checkConnectedSoon, 32);

    setTimeout(() => {
        if (settled) return;
        if (token !== deferredCreateMenuToken) {
            settled = true;
            cleanupNativeListeners();
            releaseHold();
            setNativeSearchVisualSuppression(false);
            return;
        }
        deferredCreateMenuPending = false;
        if (createMenu) {
            settled = true;
            cleanupNativeListeners();
            releaseHold();
            return;
        }
        if (finishConnected()) return;

        settled = true;
        cleanupNativeListeners();
        releaseHold();
        suppressNativeDropUntil = performance.now() + 800;
        openCreateMenu(canvas, linkSnapshot.targetNode, detail, allowed);
        closeNativeNodeSearchSoon();
    }, 70);
    return true;
}

function installQuickCreateCapture(canvas) {
    if (!canvas?.canvas || !canvas?.linkConnector?.events) return false;
    if (canvas === quickCreateCaptureCanvas && canvas.__h3EasyQuickCreateCaptureInstalled) return true;

    // Nodes 2.0 can replace app.canvas while the page is starting. A module-global
    // "installed" flag leaves the handlers attached to the discarded canvas and
    // makes the live canvas rely on the less reliable mouse-up fallback. Remove the
    // old global listeners and install against the current canvas instance instead.
    quickCreateCaptureCleanup?.();
    quickCreateCaptureCleanup = null;
    quickCreateCaptureCanvas = canvas;
    canvas.__h3EasyQuickCreateCaptureInstalled = true;
    const handler = (event) => {
        // A ContextMenu item click also bubbles through the global pointer-up
        // listeners while the temporary connector is still being held. Without
        // this guard, the first menu click is mistaken for another canvas drop:
        // the temporary line is reset and the menu is reopened before its item
        // callback can create the resource node.
        if (createMenu || deferredCreateMenuPending || event?.target?.closest?.(".litecontextmenu")) return;
        if (event?.button > 0 || performance.now() - lastCapturedDropAt < 80) return;
        const pending = getPendingConnectorLink(canvas);
        if (!pending) return;
        const [x, y] = pointerGraphPosition(canvas, event);
        if (pending.direction === "from_output") {
            const target = (canvas.graph?._nodes || []).find((node) => {
                if (!isMediaConsumer(node)) return false;
                const dot = getMediaDot(node);
                return dot && Math.hypot(x - dot.x, y - dot.y) <= 18;
            });
            if (!target) return;
            if (isSameNode(target, pending.sourceNode)) return;
            if (isMediaBridgeOutput(pending.sourceNode, pending.sourceSlot, pending.sourceType)) {
                if (!hasVirtualMediaLinks(target)) return;
                lastCapturedDropAt = performance.now();
                event.preventDefault?.();
                event.stopPropagation?.();
                event.stopImmediatePropagation?.();
                canvas.linkConnector.reset?.();
                return;
            }
            if (getNativeMediaBridgeLink(target)) {
                lastCapturedDropAt = performance.now();
                event.preventDefault?.();
                event.stopPropagation?.();
                event.stopImmediatePropagation?.();
                canvas.linkConnector.reset?.();
                return;
            }
            const added = addVirtualLink(target, pending.sourceNode, pending.sourceSlot, pending.sourceType);
            if (!added) return;
            lastCapturedDropAt = performance.now();
            event.preventDefault?.();
            event.stopPropagation?.();
            event.stopImmediatePropagation?.();
            canvas.linkConnector.reset?.();
            closeNativeNodeSearchSoon();
            return;
        }
        const allowed = mediaReferenceMode(pending.targetNode) ? ["image", "video", "audio"] : ["image"];
        if (scheduleDeferredInputCreateMenu(canvas, event, pending, allowed)) {
            lastCapturedDropAt = performance.now();
        }
    };
    const pointerTargets = [window, document, canvas.canvas];
    for (const target of pointerTargets) {
        target.addEventListener?.("pointerup", handler, true);
        target.addEventListener?.("mouseup", handler, true);
    }

    const events = canvas.linkConnector.events;
    const originalDispatch = typeof events.dispatch === "function" ? events.dispatch : null;
    const originalDispatchEvent = events.dispatchEvent;
    let wrappedDispatch = null;
    let wrappedDispatchEvent = null;
    if (originalDispatch) {
        wrappedDispatch = function dispatchWithMediaDropGuard(type, detail) {
            if (type === "before-drop-links") primeInputDropSuppression(canvas);
            if (shouldSuppressNativeDrop(type)) {
                closeNativeNodeSearchSoon();
                return false;
            }
            return originalDispatch.call(events, type, detail);
        };
        events.dispatch = wrappedDispatch;
    }
    wrappedDispatchEvent = function dispatchEventWithMediaDropGuard(event) {
        if (event?.type === "before-drop-links") primeInputDropSuppression(canvas);
        if (shouldSuppressNativeDrop(event?.type)) {
            suppressNativeDrop(event);
            return false;
        }
        return originalDispatchEvent.call(events, event);
    };
    events.dispatchEvent = wrappedDispatchEvent;
    const beforeDropLinksHandler = () => primeInputDropSuppression(canvas);
    const droppedOnCanvasHandler = (event) => {
        if (shouldSuppressNativeDrop(event?.type)) suppressNativeDrop(event);
    };
    events.addEventListener("before-drop-links", beforeDropLinksHandler, { capture: true });
    events.addEventListener("dropped-on-canvas", droppedOnCanvasHandler, { capture: true });

    quickCreateCaptureCleanup = () => {
        for (const target of pointerTargets) {
            target.removeEventListener?.("pointerup", handler, true);
            target.removeEventListener?.("mouseup", handler, true);
        }
        events.removeEventListener?.("before-drop-links", beforeDropLinksHandler, { capture: true });
        events.removeEventListener?.("dropped-on-canvas", droppedOnCanvasHandler, { capture: true });
        if (wrappedDispatch && events.dispatch === wrappedDispatch) events.dispatch = originalDispatch;
        if (events.dispatchEvent === wrappedDispatchEvent) events.dispatchEvent = originalDispatchEvent;
        canvas.__h3EasyQuickCreateCaptureInstalled = false;
        if (quickCreateCaptureCanvas === canvas) quickCreateCaptureCanvas = null;
    };
    return true;
}

function drawLinks(canvas, ctx) {
    const graph = canvas?.graph || app.graph;
    if (!graph?._nodes || canvas.links_render_mode === globalThis.LiteGraph?.HIDDEN_LINK) return;
    let missingLinkFound = false;
    for (const targetNode of graph._nodes) {
        if (!isMediaConsumer(targetNode)) continue;
        const links = ensureLinks(targetNode);
        for (const link of links) {
            const geometry = linkGeometry(targetNode, link);
            if (!geometry) {
                missingLinkFound = true;
                continue;
            }
            const highlighted = linkHighlighted(canvas, targetNode, geometry.sourceNode);
            const color = linkColor(canvas, targetNode, geometry.sourceNode, link);
            const width = canvas.connections_width || 3;
            ctx.save();
            ctx.lineJoin = "round";
            ctx.shadowBlur = 0;
            ctx.shadowColor = "transparent";
            ctx.beginPath();
            ctx.moveTo(geometry.source[0], geometry.source[1]);
            ctx.bezierCurveTo(geometry.source[0] + 80, geometry.source[1], geometry.target[0] - 80, geometry.target[1], geometry.target[0], geometry.target[1]);
            ctx.lineWidth = width + 4;
            ctx.strokeStyle = canvas.render_connections_border !== false && !canvas.low_quality ? COLOR_LINK_BORDER : "transparent";
            if (ctx.strokeStyle !== "transparent") ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(geometry.source[0], geometry.source[1]);
            ctx.bezierCurveTo(geometry.source[0] + 80, geometry.source[1], geometry.target[0] - 80, geometry.target[1], geometry.target[0], geometry.target[1]);
            ctx.lineWidth = width;
            ctx.strokeStyle = color;
            ctx.stroke();
            if (canvas.linkMarkerShape !== 0 && (canvas.ds?.scale ?? 1) >= 0.6 && canvas.highquality_render !== false) {
                ctx.beginPath();
                ctx.arc(geometry.mid[0], geometry.mid[1], 5, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.fill();
                ctx.fillStyle = highlighted ? "#222" : "#fff";
                ctx.font = "bold 7px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(String(link.order || 1), geometry.mid[0], geometry.mid[1] + 0.3);
            }
            ctx.restore();
        }
    }
    if (missingLinkFound) requestMentionPreviewRefresh();
}

function patchCanvas() {
    const canvas = app.canvas;
    if (!canvas || canvas.__h3EasyCanvasPatched || typeof canvas.drawConnections !== "function") return;
    canvas.__h3EasyCanvasPatched = true;
    patchedCanvas = true;
    const originalDraw = canvas.drawConnections;
    canvas.drawConnections = function drawConnectionsWithH3Links(ctx) {
        const result = originalDraw?.apply(this, arguments);
        const connectionContext = ctx || this.bgctx || this.ctx;
        const onConnectionLayer = connectionContext?.canvas === this?.bgcanvas || connectionContext === this?.bgctx || !this?.bgcanvas;
        if (connectionContext && onConnectionLayer) drawLinks(this, connectionContext);
        return result;
    };

    const originalDown = canvas.processMouseDown;
    canvas.processMouseDown = function processMouseDownWithH3Links(event) {
        if (!getInputConnection(this)) {
            const [x, y] = graphPosition(this, event);
            const hit = hitTestLinks(this.graph || app.graph, x, y);
            if (hit) {
                openLinkMenu(this, hit, event);
                event?.preventDefault?.();
                event?.stopImmediatePropagation?.();
                return true;
            }
        }
        const result = originalDown?.apply(this, arguments);
        return result;
    };

    const linkPointerHandler = (event) => {
        if (getPendingConnectorLink(canvas) || connectingOutput(canvas) || connectingInput(canvas)) return;
        const [x, y] = graphPosition(canvas, event);
        const hit = hitTestLinks(canvas.graph || app.graph, x, y);
        if (!hit) return;
        openLinkMenu(canvas, hit, event);
        event.preventDefault?.();
        event.stopPropagation?.();
        event.stopImmediatePropagation?.();
    };
    canvas.canvas?.addEventListener?.("pointerdown", linkPointerHandler, true);
    installQuickCreateCapture(canvas);
}

function getInputConnection(canvas) {
    const node = canvas?.connecting_node || canvas?.connectingNode;
    const input = canvas?.connecting_input || canvas?.connectingInput;
    if (!node || !isMediaConsumer(node) || !input) return null;
    const slot = typeof input === "number" ? node.inputs?.[input] : input;
    if (String(slot?.name || "") !== "media") return null;
    return { targetNode: node };
}

function promptInputSlot(node) {
    return (node?.inputs || []).find((input) => String(input?.name || "") === "prompt") || null;
}

function promptInputIsConnected(node) {
    return promptInputSlot(node)?.link != null;
}

function buildRuntimePrompt(node, runtimeLinks) {
    const promptWidget = getWidget(node, "prompt");
    const fallback = String(promptWidget?.value || "");
    const doc = activePromptDoc(node);
    if (!Array.isArray(doc?.parts)) return fallback;
    const loaderOptions = mediaLoaderReferenceOptions(node);
    return doc.parts.map((part) => {
        if (part?.type === "dialogue") return `<d>${String(part.text || "")}</d>`;
        if (part?.type !== "mention") return String(part?.text || "");
        const mediaType = String(part.mediaType || "image").toLowerCase();
        if (loaderOptions) {
            const option = findMentionOption(loaderOptions, part, referenceMentionMode(node));
            if (!option) return "";
            return isImageNode(node) ? option.tag : `${RUNTIME_REF_PREFIX}${option.mediaIndex}__`;
        }
        const partSourceId = part.sourceId != null && Number.isFinite(Number(part.sourceId)) ? Number(part.sourceId) : null;
        const partOrdinal = Number(part.ordinal);
        if (isImageNode(node) && getNativeMediaBridgeLink(node)) {
            const option = findMentionOption(mentionOptions(node), part, referenceMentionMode(node));
            return option?.tag || String(part.tag || part.token || "");
        }
        let index = -1;
        if ((referenceMentionMode(node) === "index" || partSourceId == null) && Number.isFinite(partOrdinal) && partOrdinal > 0) {
            let ordinal = 0;
            for (let runtimeIndex = 0; runtimeIndex < runtimeLinks.length; runtimeIndex += 1) {
                const link = runtimeLinks[runtimeIndex];
                if (String(link.media_type || "image").toLowerCase() !== mediaType) continue;
                ordinal += 1;
                if (ordinal === partOrdinal) {
                    index = runtimeIndex;
                    break;
                }
            }
        }
        if (index < 0 && partSourceId != null) {
            index = runtimeLinks.findIndex((link) =>
                Number(link.source_id) === partSourceId
                && Number(link.source_slot) === Number(part.sourceSlot || 0)
                && String(link.media_type || "image").toLowerCase() === mediaType
            );
        }
        if (index >= 0) return `${RUNTIME_REF_PREFIX}${index + 1}__`;
        if (!canUseMediaMentions(node)) return String(part.tag || part.token || "");
        return `${UNRESOLVED_REF_PREFIX}${mediaType}__`;
    }).join("");
}

function preserveLinkedPromptInput(promptNode, node, name, fallbackValue) {
    const input = node?.inputs?.find((slot) => String(slot?.name || "") === name);
    if (input?.link != null) {
        const link = getNativeGraphLink(node.graph || app.graph, input.link);
        const originId = link?.origin_id ?? link?.originId;
        const originSlot = link?.origin_slot ?? link?.originSlot ?? 0;
        if (originId != null) {
            promptNode.inputs[name] = [String(originId), Number(originSlot) || 0];
            return;
        }
    }

    const existing = promptNode?.inputs?.[name];
    if (Array.isArray(existing) && existing.length >= 2) return;
    promptNode.inputs[name] = fallbackValue;
}

function patchGraphToPrompt() {
    if (patchedPrompt || typeof app.graphToPrompt !== "function") return;
    patchedPrompt = true;
    const original = app.graphToPrompt;
    app.graphToPrompt = async function graphToPromptWithOrderedMedia() {
        const promptData = await original.apply(this, arguments);
        const output = promptData?.output || {};
        for (const node of app.graph?._nodes || []) {
            // Segment Refine has its own inputs and is intentionally excluded
            // from the main/context media patch above. Its localized combo
            // labels still need to be converted back to backend enum values.
            if (isAnySegmentRefineNode(node)) {
                const promptNode = output[String(node.id)];
                if (!promptNode) continue;
                promptNode.inputs ||= {};
                if (!Array.isArray(promptNode.inputs.refine_mode)) {
                    promptNode.inputs.refine_mode = canonicalOption(
                        "refine_mode",
                        getWidgetValue(node, "refine_mode", "pixel_resize"),
                    );
                }
                if (!Array.isArray(promptNode.inputs.refine_execution)) {
                    promptNode.inputs.refine_execution = canonicalOption(
                        "refine_execution",
                        getWidgetValue(node, "refine_execution", "whole_segment"),
                    );
                }
                // The 2D node's sizing combo holds a localized label; its
                // backend dispatches on the English display string.
                if (isSegmentRefine2DNode(node) && !Array.isArray(promptNode.inputs.latent_upscale_sizing)) {
                    promptNode.inputs.latent_upscale_sizing = canonicalOption(
                        "latent_upscale_sizing",
                        getWidgetValue(node, "latent_upscale_sizing", "scale by multiplier"),
                    );
                }
                continue;
            }
            if (isMediaLoaderAdvanced(node)) {
                const promptNode = output[String(node.id)];
                if (!promptNode) continue;
                promptNode.inputs ||= {};
                // The loader never self-contains data cross-node: the plan names
                // the merged file/wired order, and only wired entries also get a
                // media_N reference. Disabled entries are dropped from both, so
                // they neither load nor execute upstream.
                const { plan, wired } = mediaLoaderAdvancedPlan(node);
                for (let index = 1; index <= MEDIA_LOADER_ADVANCED_MAX_LINKS; index += 1) {
                    delete promptNode.inputs[`media_${index}`];
                    delete promptNode.inputs[`media_type_${index}`];
                }
                promptNode.inputs.media_slots = JSON.stringify(plan);
                for (const { index, item } of wired) {
                    if (!output[String(item.sourceId)]) continue;
                    promptNode.inputs[`media_${index}`] = [String(item.sourceId), Number(item.sourceSlot) || 0];
                    promptNode.inputs[`media_type_${index}`] = item.type;
                }
                continue;
            }
            if (!isTarget(node)) continue;
            const promptNode = output[String(node.id)];
            if (!promptNode) continue;
            promptNode.inputs ||= {};
            const mediaBridgeLink = getMediaBridgeLink(node);
            if (mediaBridgeLink) promptNode.inputs.media = [String(mediaBridgeLink.source_id), mediaBridgeLink.source_slot];
            else delete promptNode.inputs.media;
            for (let index = 1; index <= transportMediaLimit(node); index += 1) {
                delete promptNode.inputs[`media_${index}`];
                delete promptNode.inputs[`media_type_${index}`];
            }
            if (node.__h3Editor) syncPromptFromEditor(node, false);
            const runtimeLinks = mediaBridgeLink
                ? []
                : normalizeLinks(node).filter((link) => Boolean(output[String(link.source_id)]));
            runtimeLinks.forEach((link, index) => {
                const source = output[String(link.source_id)];
                const slot = Number(link.source_slot) || 0;
                promptNode.inputs[`media_${index + 1}`] = [String(link.source_id), slot];
                promptNode.inputs[`media_type_${index + 1}`] = String(link.media_type || "image");
            });
            const promptInput = promptInputSlot(node);
            const promptLinkId = promptInput?.link;
            const existingPromptLink = promptNode.inputs.prompt;
            const hasPromptConnection = promptLinkId != null || Array.isArray(existingPromptLink);
            if (!hasPromptConnection) {
                node.__h3SubmittedSlotId = activeSlotId(node);
                promptNode.inputs.prompt = buildRuntimePrompt(node, runtimeLinks);
            } else if (promptLinkId != null && (!Array.isArray(existingPromptLink) || existingPromptLink.length < 2)) {
                // ComfyUI normally preserves connected widget inputs in graphToPrompt.
                // Reconstruct the link as a fallback for frontends that omit it after
                // the custom DOM editor replaces the native prompt widget.
                const promptLink = getNativeGraphLink(node.graph || app.graph, promptLinkId);
                const originId = promptLink?.origin_id ?? promptLink?.originId;
                const originSlot = promptLink?.origin_slot ?? promptLink?.originSlot ?? 0;
                if (originId != null) promptNode.inputs.prompt = [String(originId), Number(originSlot) || 0];
            }
            if (isImageNode(node)) {
                promptNode.inputs.resolution = canonicalOption("resolution", getWidgetValue(node, "resolution", "2K"));
                promptNode.inputs.aspect_ratio = canonicalOption("aspect_ratio", getWidgetValue(node, "aspect_ratio", "1:1"));
                preserveLinkedPromptInput(promptNode, node, "width", Number(getWidgetValue(node, "width", 2048)));
                preserveLinkedPromptInput(promptNode, node, "height", Number(getWidgetValue(node, "height", 2048)));
                promptNode.inputs.advanced = isAdvancedEnabled(node);
                promptNode.inputs.ref_image_size = canonicalOption("ref_image_size", getWidgetValue(node, "ref_image_size", "auto"));
                promptNode.inputs.reference_mention_mode = referenceMentionMode(node);
                promptNode.inputs.prompt_optimizer_settings = false;
                promptNode.inputs.prompt_optimizer_resources = JSON.stringify(promptOptimizerResources(node));
                promptNode.inputs.prompt_optimizer_marker = JSON.stringify(node.properties?.[PROMPT_AUTO_MARKER_PROP] || {});
                promptNode.inputs.prompt_optimizer_prompt_connected = hasPromptConnection;
                continue;
            }
            promptNode.inputs.mode = canonicalOption("mode", getWidgetValue(node, "mode", MODE_IMAGE));
            if (!isSelectedVideoContextNode(node)) {
                promptNode.inputs.resolution = canonicalOption("resolution", getWidgetValue(node, "resolution", "480P"));
                promptNode.inputs.aspect_ratio = canonicalOption("aspect_ratio", getWidgetValue(node, "aspect_ratio", "16:9"));
                preserveLinkedPromptInput(promptNode, node, "width", Number(getWidgetValue(node, "width", 1344)));
                preserveLinkedPromptInput(promptNode, node, "height", Number(getWidgetValue(node, "height", 768)));
                preserveLinkedPromptInput(
                    promptNode,
                    node,
                    "seconds",
                    Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Number(getWidgetValue(node, "seconds", 5)) || 5)),
                );
            } else {
                // The selected-video context derives canvas and duration from
                // the connected candidate VIDEO; do not inject the legacy
                // Easy resolution widgets into its prompt payload.
                delete promptNode.inputs.resolution;
                delete promptNode.inputs.aspect_ratio;
                delete promptNode.inputs.width;
                delete promptNode.inputs.height;
                delete promptNode.inputs.seconds;
                delete promptNode.inputs.fps;
            }
            promptNode.inputs.advanced = asBoolean(getWidgetValue(node, "advanced", false));
            promptNode.inputs.prompt_optimizer_settings = false;
            promptNode.inputs.prompt_optimizer_scene_guide = promptOptimizerGuideForNode(node);
            promptNode.inputs.prompt_optimizer_resources = JSON.stringify(promptOptimizerResources(node));
            promptNode.inputs.prompt_optimizer_marker = JSON.stringify(node.properties?.[PROMPT_AUTO_MARKER_PROP] || {});
            promptNode.inputs.prompt_optimizer_prompt_connected = hasPromptConnection;
            if (!isSelectedVideoContextNode(node)) {
                promptNode.inputs.fps = Number(getWidgetValue(node, "fps", 24));
            }
            promptNode.inputs.keyframe_role = canonicalOption("keyframe_role", getWidgetValue(node, "keyframe_role", KEYFRAME_FIRST));
            promptNode.inputs.ref_image_size = canonicalOption("ref_image_size", getWidgetValue(node, "ref_image_size", REF_IMAGE_1K));
            promptNode.inputs.reference_mention_mode = canonicalOption("reference_mention_mode", getWidgetValue(node, "reference_mention_mode", "index"));
            if (isContextSegmentsNode(node)) {
                promptNode.inputs.audio_mode = canonicalOption(
                    "audio_mode",
                    getWidgetValue(node, "audio_mode", CONTEXT_AUDIO_GENERATED),
                );
                // Context Segments uses the per-segment seconds string as the
                // authoritative duration plan. Preserve an external link to
                // this widget instead of replacing it with the stale local
                // widget value during graph-to-prompt normalization.
                preserveLinkedPromptInput(
                    promptNode,
                    node,
                    "segment_seconds",
                    String(getWidgetValue(node, "segment_seconds", "") || ""),
                );
                promptNode.inputs.context_length = Number(getWidgetValue(node, "context_length", 5)) || 5;
                promptNode.inputs.continuity_mode = canonicalOption(
                    "continuity_mode",
                    getWidgetValue(node, "continuity_mode", CONTINUITY_LATENT),
                );
                promptNode.inputs.context_prompt_optimizer_mode = canonicalOption(
                    "context_prompt_optimizer_mode",
                    getWidgetValue(node, "context_prompt_optimizer_mode", "whole_sequence"),
                );
                promptNode.inputs.context_prompt_optimizer_concurrency = Math.max(
                    1,
                    Math.min(20, Number(getWidgetValue(node, "context_prompt_optimizer_concurrency", 3)) || 3),
                );
            } else if (isSelectedVideoContextNode(node)) {
                promptNode.inputs.segment_mode = canonicalOption(
                    "selected_video_segment_mode",
                    getWidgetValue(node, "segment_mode", SELECTED_VIDEO_SEGMENT_WHOLE),
                );
                promptNode.inputs.segment_cuts = String(getWidgetValue(node, "segment_cuts", "") || "");
                promptNode.inputs.context_length = Number(getWidgetValue(node, "context_length", 5)) || 5;
                promptNode.inputs.continuity_mode = canonicalOption(
                    "continuity_mode",
                    getWidgetValue(node, "continuity_mode", CONTINUITY_LATENT),
                );
                promptNode.inputs.context_prompt_optimizer_mode = canonicalOption(
                    "context_prompt_optimizer_mode",
                    getWidgetValue(node, "context_prompt_optimizer_mode", "whole_sequence"),
                );
                promptNode.inputs.context_prompt_optimizer_concurrency = Math.max(
                    1,
                    Math.min(20, Number(getWidgetValue(node, "context_prompt_optimizer_concurrency", 3)) || 3),
                );
            }
        }
        return promptData;
    };
}

function editorText(editor) {
    let result = "";
    const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            result += String(node.textContent || "").replaceAll("\u200B", "");
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.classList?.contains("h3-mention-chip")) {
            result += node.dataset.token || "";
            return;
        }
        if (node.tagName === "BR") {
            result += "\n";
            return;
        }
        const block = ["DIV", "P"].includes(node.tagName);
        if (block && result && !result.endsWith("\n")) result += "\n";
        for (const child of node.childNodes || []) visit(child);
    };
    for (const child of editor.childNodes || []) visit(child);
    return result;
}

function sourceLabel(node) {
    return String(node?.title || node?.comfyClass || node?.type || "Media");
}

function widgetFilename(value) {
    const candidate = typeof value === "object" ? (value?.filename || value?.name || "") : value;
    const text = String(candidate || "").trim();
    if (!text || /^data:|^blob:|^https?:/i.test(text)) return "";
    return text.split(/[\\/]/).pop() || text;
}

function sourceFilename(node, mediaType) {
    if (!node) return "";
    const preferred = {
        image: ["image", "filename", "file"],
        video: ["video", "file", "filename", "video_file", "videofile"],
        audio: ["audio", "file", "filename", "audio_file", "audiofile"],
    }[mediaType] || ["file", "filename"];
    const preferredSet = new Set(preferred);
    const widgets = Array.isArray(node.widgets) ? node.widgets : [];
    const ordered = [
        ...widgets.filter((widget) => preferredSet.has(String(widget?.name || "").toLowerCase())),
        ...widgets,
    ];
    for (const widget of ordered) {
        const name = String(widget?.name || "").toLowerCase();
        if (name.includes("prefix")) continue;
        const filename = widgetFilename(widget?.value);
        if (!filename) continue;
        if (preferredSet.has(name) || /\.(png|jpe?g|webp|gif|bmp|mp4|webm|mov|mkv|avi|m4v|mp3|wav|flac|ogg|m4a)$/i.test(filename)) return filename;
    }
    return widgetFilename(node?.properties?.filename || node?.properties?.file || "");
}

function mediaLoaderState(node) {
    if (!isMediaLoader(node)) return { images: [], audios: [], videos: [], disabled: { images: [], audios: [], videos: [] } };
    let value = getWidgetValue(node, "media_state", "");
    if (typeof value === "string") {
        try { value = JSON.parse(value || "{}"); } catch { value = {}; }
    }
    const state = { images: [], audios: [], videos: [], disabled: {} };
    for (const group of MEDIA_LOADER_GROUPS) {
        const values = Array.isArray(value?.[group.key]) ? value[group.key] : [];
        const normalized = values.map((entry) => {
            const filename = typeof entry === "object" ? entry?.filename : entry;
            return String(filename || "").replaceAll("\\", "/").replace(/^\/+/, "").trim();
        }).filter((filename) => filename && !filename.split("/").includes(".."))
            .filter((filename, index, list) => list.indexOf(filename) === index);
        state[group.key] = normalized;
        state.disabled[group.key] = values.filter((entry) => entry && typeof entry === "object" && entry.enabled === false)
            .map((entry) => String(entry.filename || "").replaceAll("\\", "/").replace(/^\/+/, "").trim())
            .filter((filename) => normalized.includes(filename));
    }
    return state;
}

function mediaLoaderEntryUrl(filename, type) {
    if (!filename) return "";
    const params = new URLSearchParams({ filename: String(filename), type: "input" });
    return `/view?${params.toString()}`;
}

function mediaViewUrl(asset) {
    if (!asset?.filename) return "";
    const params = new URLSearchParams({
        filename: String(asset.filename),
        type: String(asset.storage || "input"),
    });
    if (asset.subfolder) params.set("subfolder", String(asset.subfolder));
    return `/view?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Advanced Media Loader: one ordered list per media type
// ---------------------------------------------------------------------------
// Uploaded files live in media_state and wired inputs live in the
// minimax_h3_virtual_media_links property. Both are positional-free stores, so
// neither can express "file, wired, file" ordering on its own. The order
// property is the single source of truth for the advanced loader and the two
// legacy stores are projected back from it, which keeps canvas drawing, prompt
// transport and the plain loader's data format untouched.

function mediaLoaderDeriveOrder(node) {
    const state = mediaLoaderState(node);
    const result = {};
    for (const group of MEDIA_LOADER_GROUPS) {
        result[group.type] = (state[group.key] || []).map((filename) => ({
            kind: "file",
            filename,
            type: group.type,
            enabled: !state.disabled[group.key].includes(filename),
        }));
    }
    for (const link of normalizeLinks(node, false)) {
        const type = String(link.media_type || "image").toLowerCase();
        if (!result[type]) continue;
        result[type].push({
            kind: "wired",
            sourceId: Number(link.source_id),
            sourceSlot: Number(link.source_slot) || 0,
            type,
            enabled: true,
        });
    }
    return result;
}

function mediaLoaderReadOrder(node) {
    const raw = node?.properties?.[MEDIA_LOADER_ORDER_PROP];
    const derived = mediaLoaderDeriveOrder(node);
    const canResolve = typeof app.graph?.getNodeById === "function";
    const result = {};
    for (const group of MEDIA_LOADER_GROUPS) {
        const list = Array.isArray(raw?.[group.type]) ? raw[group.type] : null;
        if (!list) {
            result[group.type] = derived[group.type];
            continue;
        }
        const items = [];
        const seen = new Set();
        for (const entry of list) {
            if (!entry || typeof entry !== "object") continue;
            if (entry.k === "w") {
                const sourceId = Number(entry.id);
                if (!Number.isFinite(sourceId)) continue;
                const sourceSlot = Number(entry.s) || 0;
                const key = `w:${sourceId}:${sourceSlot}`;
                if (seen.has(key)) continue;
                if (canResolve && !app.graph.getNodeById(sourceId)) continue;
                seen.add(key);
                items.push({
                    kind: "wired",
                    sourceId,
                    sourceSlot,
                    type: group.type,
                    enabled: entry.off !== true,
                });
                continue;
            }
            const filename = String(entry.n || "").replaceAll("\\", "/").replace(/^\/+/, "").trim();
            if (!filename || filename.split("/").includes("..")) continue;
            const key = `f:${filename}`;
            if (seen.has(key)) continue;
            seen.add(key);
            items.push({ kind: "file", filename, type: group.type, enabled: entry.off !== true });
        }
        // The order property is authoritative for what it lists, but it can be
        // behind the two legacy stores: a wire dropped while the property was
        // stale, or a file uploaded through a path that only touched
        // media_state. Adopt the leftovers at the end instead of hiding them.
        for (const item of derived[group.type]) {
            const key = mediaLoaderItemKey(item);
            if (seen.has(key)) continue;
            seen.add(key);
            items.push(item);
        }
        result[group.type] = items;
    }
    return result;
}

// Project the order back into the two stores the rest of the plugin reads.
function mediaLoaderProjectStores(node, order) {
    node.properties ||= {};
    const state = {};
    for (const group of MEDIA_LOADER_GROUPS) {
        state[group.key] = (order[group.type] || [])
            .filter((item) => item.kind === "file")
            .map((item) => (item.enabled === false
                ? { filename: item.filename, enabled: false }
                : { filename: item.filename }));
    }
    const value = JSON.stringify(state);
    const widget = getWidget(node, "media_state");
    if (widget) {
        widget.value = value;
        if (widget._state) widget._state.value = value;
    }
    node.properties.media_loader_state = value;
    // Wired items keep using the main node's virtual-link format so the canvas
    // draws them with the normal curve renderer and older builds still parse
    // the property. Disabled items stay listed: their wire is still on canvas.
    const links = [];
    for (const group of MEDIA_LOADER_GROUPS) {
        let ordinal = 0;
        for (const item of order[group.type] || []) {
            if (item.kind !== "wired") continue;
            ordinal += 1;
            links.push({
                source_id: Number(item.sourceId),
                source_slot: Number(item.sourceSlot) || 0,
                source_type: "*",
                media_type: group.type,
                order: ordinal,
            });
        }
    }
    node.properties[LINKS_PROP] = links;
}

function mediaLoaderWriteOrder(node, order) {
    node.properties ||= {};
    const serialized = {};
    for (const group of MEDIA_LOADER_GROUPS) {
        serialized[group.type] = (order[group.type] || []).map((item) => {
            const prefix = item.kind === "wired"
                ? { k: "w", id: Number(item.sourceId), s: Number(item.sourceSlot) || 0 }
                : { k: "f", n: item.filename };
            return item.enabled === false ? { ...prefix, off: true } : prefix;
        });
    }
    node.properties[MEDIA_LOADER_ORDER_PROP] = serialized;
    mediaLoaderProjectStores(node, order);
}

// New wires land at the end of their type section, matching the plain loader's
// append-on-connect behaviour.
function mediaLoaderAppendWiredItem(node, sourceId, sourceSlot, mediaType) {
    const type = String(mediaType || "image").toLowerCase();
    if (!MEDIA_LOADER_GROUPS.some((group) => group.type === type)) return;
    const order = mediaLoaderReadOrder(node);
    const items = order[type] || [];
    const exists = items.some((item) => item.kind === "wired"
        && Number(item.sourceId) === Number(sourceId)
        && Number(item.sourceSlot) === (Number(sourceSlot) || 0));
    if (exists) return;
    items.push({ kind: "wired", sourceId: Number(sourceId), sourceSlot: Number(sourceSlot) || 0, type, enabled: true });
    order[type] = items;
    mediaLoaderWriteOrder(node, order);
}

// The transport plan handed to the backend. Every enabled item is listed in
// display order; wired items also claim one of the 45 media_N sockets.
function mediaLoaderAdvancedPlan(node) {
    const order = mediaLoaderReadOrder(node);
    const plan = [];
    const wired = [];
    let linkIndex = 0;
    for (const group of MEDIA_LOADER_GROUPS) {
        for (const item of order[group.type] || []) {
            if (item.enabled === false) continue;
            if (item.kind === "file") {
                plan.push({ f: item.filename });
                continue;
            }
            linkIndex += 1;
            plan.push({ l: linkIndex });
            wired.push({ index: linkIndex, item });
        }
    }
    return { plan, wired };
}

// Items for one section, in display order. The plain loader can only hold
// files, so its items are derived from the filename library directly.
function mediaLoaderReadItems(node, group) {
    if (isMediaLoaderAdvanced(node)) return mediaLoaderReadOrder(node)[group.type] || [];
    const state = mediaLoaderState(node);
    return (state[group.key] || []).map((filename) => ({
        kind: "file",
        filename,
        type: group.type,
        enabled: !state.disabled[group.key].includes(filename),
    }));
}

function mediaLoaderWriteItems(node, group, items) {
    if (isMediaLoaderAdvanced(node)) {
        const order = mediaLoaderReadOrder(node);
        order[group.type] = items;
        mediaLoaderWriteOrder(node, order);
    } else {
        const next = mediaLoaderReadState(node);
        next[group.key] = items.map((item) => item.filename);
        next.disabled[group.key] = items.filter((item) => item.enabled === false).map((item) => item.filename);
        mediaLoaderWriteState(node, next);
        return;
    }
    mediaLoaderNotifyStateChanged(node);
}

function mediaLoaderItemKey(item) {
    return item?.kind === "wired"
        ? `w:${item.sourceId}:${item.sourceSlot}`
        : `f:${item.filename}`;
}

function mediaLoaderWiredSource(item) {
    if (item?.kind !== "wired") return null;
    return app.graph?.getNodeById?.(Number(item.sourceId)) || null;
}

// While a workflow is being configured, nodes that have not been configured
// yet still carry their creation defaults (for LoadImage, the first file in
// input/, i.e. the alphabetically first option). Reading those defaults stamps
// the wrong picture onto every wired card, and the panel never repaints once
// the remaining nodes are configured. Treat every wired source as unreadable
// until the configure pass finishes; afterConfigureGraph repaints the panels.
function mediaLoaderGraphIsConfiguring() {
    return mediaLoaderGraphConfiguring || app?.configuringGraph === true;
}

function refreshMediaLoaderPreviews() {
    for (const node of app.graph?._nodes || []) {
        if (isMediaLoaderAdvanced(node)) mediaLoaderRender(node);
    }
}

// A wired card needs a URL to show anything. Prefer the source's own file
// widget (direct loader); fall back to the artifact a downstream preview or
// save node already wrote, which is what the 获取预览 button fills in.
function mediaLoaderWiredAsset(item) {
    if (item?.kind !== "wired") return null;
    if (mediaLoaderGraphIsConfiguring()) return null;
    const source = mediaLoaderWiredSource(item);
    if (!source) return null;
    const direct = sourceAssetDescriptor(source, item.type);
    if (direct) return direct;
    return previewOutputAsset(source, Number(item.sourceSlot) || 0, item.type)?.asset || null;
}

function mediaLoaderItemLabel(item) {
    if (item?.kind === "wired") {
        const source = mediaLoaderWiredSource(item);
        // Do not flash the unconfigured combo default as the card's name.
        if (mediaLoaderGraphIsConfiguring()) return sourceLabel(source);
        return sourceFilename(source, item.type) || sourceLabel(source);
    }
    return String(item?.filename || "");
}

function mediaLoaderMentionOptions(source, targetNode = source, includeDisabled = false) {
    source = isMediaLoader(source) ? source : null;
    if (!source) return [];
    const result = [];
    const counts = { image: 0, video: 0, audio: 0 };
    let mediaIndex = 0;
    // Match the loader bundle's serialized order exactly. H3 still assigns
    // the official type-local Picture/Video/Audio tags downstream.
    for (const type of ["image", "audio", "video"]) {
        if (isImageNode(targetNode) && type !== "image") continue;
        const group = MEDIA_LOADER_GROUPS.find((entry) => entry.type === type);
        if (!group) continue;
        const items = mediaLoaderReadItems(source, group);
        for (const [index, item] of items.entries()) {
            const disabled = item.enabled === false;
            if (disabled && !includeDisabled) continue;
            if (!disabled) { counts[type] += 1; mediaIndex += 1; }
            const ordinal = disabled ? null : counts[type];
            const tag = promptMentionTag(type, ordinal);
            const mode = referenceMentionMode(targetNode);
            const asset = item.kind === "wired" ? mediaLoaderWiredAsset(item) : null;
            const name = mediaLoaderItemLabel(item);
            const fullLabel = name.split(/[\\/]/).pop() || name;
            const label = mode === "index" && !disabled ? `${LABELS[type] || type}${ordinal}` : truncateMentionLabel(fullLabel);
            result.push({
                type, tag, token: `@${mode === "index" ? label : fullLabel}`, label, fullLabel,
                ordinal, libraryOrdinal: index + 1, disabled, referenceMode: mode, source: TEXT.mediaLoaderMenuTitle,
                sourceId: Number(source.id), sourceSlot: 0, mediaIndex: disabled ? null : mediaIndex,
                itemKey: mediaLoaderItemKey(item),
                previewUrl: item.kind === "wired" ? mediaViewUrl(asset) : mediaLoaderEntryUrl(item.filename, type),
                filename: item.kind === "wired" ? String(asset?.filename || "") : item.filename,
                asset,
            });
        }
    }
    return result;
}

function mediaLoaderReferenceOptions(node, includeDisabled = false) {
    const native = getNativeMediaBridgeLink(node);
    const source = native ? app.graph?.getNodeById?.(Number(native.source_id)) : null;
    return source && isMediaLoader(source) ? mediaLoaderMentionOptions(source, node, includeDisabled) : null;
}

function truncateMentionLabel(value, maxLength = 22) {
    const text = String(value || "");
    if (text.length <= maxLength) return text;
    return `${text.slice(0, Math.max(4, maxLength - 1))}\u2026`;
}

function mentionOptions(node) {
    if (!mediaReferenceMode(node)) return [];
    const native = getNativeMediaBridgeLink(node);
    const loader = native ? app.graph?.getNodeById?.(Number(native.source_id)) : null;
    if (loader && isMediaLoader(loader)) return mediaLoaderMentionOptions(loader, node);
    const links = normalizeLinks(node);
    const mediaOrder = { image: 0, video: 1, audio: 2 };
    const orderedLinks = links
        .map((link, index) => ({ link, index }))
        .sort((left, right) => {
            const leftType = String(left.link.media_type || "image").toLowerCase();
            const rightType = String(right.link.media_type || "image").toLowerCase();
            return (mediaOrder[leftType] ?? 0) - (mediaOrder[rightType] ?? 0) || left.index - right.index;
        })
        .map((entry) => ({ link: entry.link, mediaIndex: entry.index + 1 }));
    const counts = { image: 0, video: 0, audio: 0 };
    const mode = referenceMentionMode(node);
    return orderedLinks.map(({ link, mediaIndex }) => {
        const type = String(link.media_type || "image");
        counts[type] = (counts[type] || 0) + 1;
        const ordinal = counts[type];
        const tag = type === "image" ? `<Picture ${ordinal}>` : type === "video" ? `<Video ${ordinal}>` : `<Audio ${ordinal}>`;
        const source = app.graph?.getNodeById?.(Number(link.source_id));
        watchMediaSourceNode(source);
        const filename = sourceFilename(source, type);
        const fullLabel = filename || sourceLabel(source);
        const label = mode === "index" ? `${LABELS[type] || type}${ordinal}` : truncateMentionLabel(fullLabel);
        return {
            type,
            tag,
            token: `@${mode === "index" ? label : fullLabel}`,
            label,
            fullLabel,
            ordinal,
            referenceMode: mode,
            source: sourceLabel(source),
            sourceId: Number(link.source_id),
            sourceSlot: Number(link.source_slot) || 0,
            mediaIndex,
            previewUrl: sourcePreviewUrl(source, type),
        };
    });
}

function findMentionOption(options, reference, mode) {
    const type = String(reference?.mediaType || reference?.type || "image").toLowerCase();
    const ordinal = Number(reference?.ordinal);
    const rawSourceId = reference?.sourceId;
    const sourceId = rawSourceId == null || rawSourceId === "" ? Number.NaN : Number(rawSourceId);
    const sourceSlot = Number(reference?.sourceSlot) || 0;
    const findByOrdinal = () => Number.isFinite(ordinal) && ordinal > 0
        ? options.find((item) => item.type === type && Number(item.ordinal) === ordinal && !item.disabled)
        : null;
    if (Number(reference?.libraryOrdinal) > 0
        || (Number.isFinite(sourceId) && isMediaLoader(app.graph?.getNodeById?.(sourceId)))) {
        // Both display modes refer to the current enabled Nth item. A saved
        // full-library position is only a fallback for older disabled chips
        // whose ordinal was cleared; it must not override an active ordinal.
        const activeOrdinal = ordinal || Number(reference?.libraryOrdinal);
        return options.find((item) => item.type === type && !item.disabled
            && Number(item.ordinal) === activeOrdinal) || null;
    }
    if (mode === "index") return findByOrdinal();
    if (Number.isFinite(sourceId)) {
        const bound = options.filter((item) => Number(item.sourceId) === sourceId
            && Number(item.sourceSlot) === sourceSlot
            && item.type === type);
        // A media loader exposes several files through the same output slot.
        // Bind its references to type-local positions in both display modes;
        // swapping cards changes the filename and thumbnail, not the H3 tag.
        if (bound.some((item) => item.filename)) {
            if (Number.isFinite(ordinal) && ordinal > 0) {
                return bound.find((item) => Number(item.ordinal) === ordinal) || null;
            }
            const filename = String(reference?.filename || "");
            if (filename) return bound.find((item) => item.filename === filename) || null;
            const fullLabel = String(reference?.fullLabel || "");
            if (fullLabel) {
                const named = bound.filter((item) => item.fullLabel === fullLabel);
                return named.length === 1 ? named[0] : null;
            }
            return null;
        }
        return bound[0] || null;
    }
    // Official tags pasted before their media exists only carry a type and an
    // ordinal. In filename mode, use that ordinal once to claim the future
    // source; after resolution updateMentionChip stores sourceId/sourceSlot and
    // the reference becomes source-bound like any other filename-mode chip.
    return findByOrdinal();
}

function pendingMediaLoaderMention(reference, mode) {
    const type = String(reference?.mediaType || reference?.type || "image").toLowerCase();
    const ordinal = Number(reference?.ordinal) || Number(reference?.libraryOrdinal) || null;
    const tag = promptMentionTag(type, ordinal);
    const label = ordinal ? `${LABELS[type] || type}${ordinal}` : String(reference?.label || "");
    return {
        type, ordinal, tag, token: tag, label, fullLabel: label,
        filename: "", previewUrl: "", mediaIndex: null,
        libraryOrdinal: Number(reference?.libraryOrdinal) || null,
        sourceId: reference?.sourceId ?? null, sourceSlot: Number(reference?.sourceSlot) || 0,
        referenceMode: mode, unresolved: true, pending: Boolean(ordinal),
    };
}

function isLikelyVideoUrl(url) {
    const value = String(url || "").toLowerCase();
    return /\.(mp4|webm|mov|mkv|avi|m4v)(?:[?#].*)?$/.test(value)
        || /[?&]filename=[^&]*\.(mp4|webm|mov|mkv|avi|m4v)(?:[&#]|$)/.test(value);
}

function mediaViewUrlFromWidgets(node, preferredNames) {
    const widgets = Array.isArray(node?.widgets) ? node.widgets : [];
    const preferred = new Set(preferredNames);
    const candidates = [
        ...widgets.filter((widget) => preferred.has(String(widget?.name || "").toLowerCase())),
        ...widgets,
    ];
    for (const widget of candidates) {
        const value = widget?.value;
        if (!value) continue;
        const filename = typeof value === "object" ? value?.filename : value;
        if (!filename) continue;
        const name = String(widget?.name || "").toLowerCase();
        if (!preferred.has(name) && !/\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(String(filename))) continue;
        const params = new URLSearchParams({
            filename: String(filename),
            type: typeof value === "object" ? String(value.type || "input") : "input",
        });
        if (typeof value === "object" && value.subfolder) params.set("subfolder", String(value.subfolder));
        return `/view?${params.toString()}`;
    }
    return "";
}

function getNodeVideoSrc(node) {
    for (const widget of node?.widgets || []) {
        const element = widget?.element;
        const video = element?.matches?.("video") ? element : element?.querySelector?.("video");
        if (video?.currentSrc || video?.src) return video.currentSrc || video.src;
    }
    return mediaViewUrlFromWidgets(node, ["video", "file", "filename", "video_file", "videofile"]);
}

async function readSelectedVideoDurationSeconds(node) {
    const sourceNode = linkedInputSourceNode(node, "selected_video");
    if (!sourceNode) return null;
    for (const widget of sourceNode.widgets || []) {
        const element = widget?.element;
        const video = element?.matches?.("video") ? element : element?.querySelector?.("video");
        const duration = Number(video?.duration);
        if (Number.isFinite(duration) && duration > 0) return duration;
    }
    const sourceUrl = getNodeVideoSrc(sourceNode);
    if (!sourceUrl) return null;
    return await new Promise((resolve) => {
        const video = document.createElement("video");
        let settled = false;
        const finish = (value) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            video.removeAttribute("src");
            video.load?.();
            resolve(Number.isFinite(value) && value > 0 ? value : null);
        };
        const timeout = setTimeout(() => finish(null), 4000);
        video.preload = "metadata";
        video.muted = true;
        video.addEventListener("loadedmetadata", () => finish(Number(video.duration)), { once: true });
        video.addEventListener("error", () => finish(null), { once: true });
        video.src = sourceUrl;
        video.load?.();
    });
}

function refreshMentionPreviews() {
    for (const node of app.graph?._nodes || []) {
        if (!isTarget(node)) continue;
        normalizeLinks(node);
        if (!canUseMediaMentions(node)) {
            closeMentionMenu(node);
            continue;
        }
        const options = mentionOptions(node);
        const loaderOptions = mediaLoaderReferenceOptions(node);
        const chipOptions = loaderOptions || options;
        const currentMode = referenceMentionMode(node);
        for (const chip of node.__h3Editor?.querySelectorAll?.(".h3-mention-chip") || []) {
            const sourceId = chip.dataset.sourceId ? Number(chip.dataset.sourceId) : null;
            const ordinal = Number(chip.dataset.ordinal) || null;
            const reference = {
                mediaType: chip.dataset.mediaType || "image",
                ordinal,
                libraryOrdinal: Number(chip.dataset.libraryOrdinal) || null,
                sourceId,
                sourceSlot: Number(chip.dataset.sourceSlot) || 0,
                filename: chip.dataset.filename || "",
                fullLabel: chip.dataset.fullLabel || "",
            };
            const option = findMentionOption(chipOptions, reference, currentMode);
            const pendingLoader = !option && (loaderOptions || reference.libraryOrdinal)
                ? pendingMediaLoaderMention(reference, currentMode) : null;
            updateMentionChip(chip, option || pendingLoader || {
                type: chip.dataset.mediaType || "image",
                token: chip.dataset.token || "",
                label: chip.dataset.label || chip.dataset.fullLabel || "",
                fullLabel: chip.dataset.fullLabel || chip.dataset.label || "",
                filename: chip.dataset.filename || "",
                referenceMode: currentMode,
                ordinal,
                libraryOrdinal: Number(chip.dataset.libraryOrdinal) || null,
                sourceId,
                sourceSlot: Number(chip.dataset.sourceSlot) || 0,
                previewUrl: "",
                unresolved: true,
                pending: sourceId == null && ordinal != null,
            });
        }
        if (node.__h3Editor) syncPromptFromEditor(node, false);
        const menu = node.__h3MentionMenu;
        if (menu) {
            const query = String(menu.mention?.query || "").toLowerCase();
            menu.options = options.filter((option) => !query || `${option.label} ${option.fullLabel || ""} ${option.source}`.toLowerCase().includes(query));
            menu.activeIndex = Math.min(menu.activeIndex, Math.max(0, menu.options.length - 1));
            renderMentionMenu(node);
        }
        node.setDirtyCanvas?.(true, true);
    }
    app.graph?.setDirtyCanvas?.(true, true);
}

function updateMentionChip(chip, option) {
    if (!chip || !option) return;
    const nextToken = option.token || option.tag || chip.dataset.token || "";
    const nextTag = option.disabled ? "" : option.tag || chip.dataset.tag || nextToken;
    const nextLabel = option.label || chip.dataset.label || nextToken;
    const nextFullLabel = option.fullLabel || nextLabel;
    const nextPreviewUrl = option.previewUrl || "";
    chip.classList.toggle("is-pending", Boolean(option.pending));
    chip.classList.toggle("is-unresolved", Boolean(option.unresolved) && !option.pending);
    chip.classList.toggle("is-disabled", Boolean(option.disabled));
    chip.dataset.token = nextToken;
    chip.dataset.tag = nextTag;
    chip.dataset.label = nextLabel;
    chip.dataset.fullLabel = nextFullLabel;
    if (option.filename != null) chip.dataset.filename = String(option.filename);
    chip.dataset.mediaType = option.type || chip.dataset.mediaType || "image";
    chip.dataset.referenceMode = option.referenceMode || chip.dataset.referenceMode || "index";
    chip.dataset.ordinal = option.disabled ? "" : Number(option.ordinal) || chip.dataset.ordinal || "";
    chip.dataset.libraryOrdinal = Number(option.libraryOrdinal) || chip.dataset.libraryOrdinal || "";
    chip.dataset.mediaIndex = option.disabled || option.unresolved ? "" : Number(option.mediaIndex) || chip.dataset.mediaIndex || "";
    chip.dataset.pendingReference = option.pending ? "true" : "";
    if (option.sourceId != null) chip.dataset.sourceId = String(option.sourceId);
    if (option.sourceSlot != null) chip.dataset.sourceSlot = String(Number(option.sourceSlot) || 0);
    chip.dataset.previewUrl = nextPreviewUrl;
    chip.title = option.disabled ? `${TEXT.mediaLoaderDisabled}: ${nextFullLabel}` : option.pending
        ? (ZH_BROWSER ? "\u7b49\u5f85\u8fde\u63a5\u5bf9\u5e94\u5e8f\u53f7\u7684\u5a92\u4f53\u7d20\u6750" : "Waiting for media with the matching index")
        : option.unresolved
            ? (ZH_BROWSER ? "\u5df2\u65ad\u5f00\uff1a\u8bf7\u91cd\u65b0\u8fde\u63a5\u6216\u5220\u9664\u8be5\u5f15\u7528" : "Disconnected: reconnect or remove this reference")
        : nextFullLabel;
    const label = chip.querySelector?.(".h3-mention-chip-label");
    if (label) label.textContent = `@${nextLabel}`;
    const thumb = chip.querySelector?.(".h3-mention-chip-thumb");
    if (thumb && (thumb.dataset?.previewUrl !== nextPreviewUrl || thumb.dataset?.mediaType !== (option.type || "image"))) {
        const replacement = makeMentionThumb(option);
        replacement.dataset.previewUrl = nextPreviewUrl;
        thumb.replaceWith(replacement);
    } else if (!thumb) {
        const replacement = makeMentionThumb(option);
        replacement.dataset.previewUrl = nextPreviewUrl;
        chip.prepend(replacement);
    }
}

function requestMentionPreviewRefresh() {
    if (mentionPreviewRefreshTimer) return;
    mentionPreviewRefreshTimer = setTimeout(() => {
        mentionPreviewRefreshTimer = null;
        refreshMentionPreviews();
    }, 0);
}

function watchMediaSourceNode(node) {
    if (!node) return;
    node.__h3MediaSourceWatchInstalled = true;
    for (const widget of node.widgets || []) {
        if (!widget || widget.__h3MediaSourceWatchInstalled) continue;
        widget.__h3MediaSourceWatchInstalled = true;
        const originalCallback = widget.callback;
        widget.callback = function onMediaSourceWidgetChange(value) {
            const result = originalCallback?.apply(this, arguments);
            requestMentionPreviewRefresh();
            return result;
        };
        const element = widget.inputEl || widget.element;
        element?.addEventListener?.("change", requestMentionPreviewRefresh, true);
        element?.addEventListener?.("input", requestMentionPreviewRefresh, true);
    }
}

function installMediaSourceNode(nodeType, nodeData) {
    const name = String(nodeData?.name || "").toLowerCase();
    if (!name.includes("loadimage") && !name.includes("loadvideo") && !name.includes("loadaudio")) return;
    if (nodeType.prototype.__h3MediaSourceInstalled) return;
    nodeType.prototype.__h3MediaSourceInstalled = true;
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3MediaSource() {
        const result = originalCreated?.apply(this, arguments);
        watchMediaSourceNode(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3MediaSource(info) {
        const result = originalConfigure?.apply(this, arguments);
        watchMediaSourceNode(this);
        requestMentionPreviewRefresh();
        return result;
    };
}

function getVideoFrameThumbnail(videoUrl) {
    if (!videoUrl) return "";
    const cached = videoThumbnailCache.get(videoUrl);
    if (cached?.dataUrl) return cached.dataUrl;
    if (cached?.loading) return "";
    if (cached?.failed) {
        if (Date.now() - Number(cached.failedAt || 0) < 1800) return "";
        videoThumbnailCache.delete(videoUrl);
    }
    if (!isLikelyVideoUrl(videoUrl) && !/^blob:|^data:video\//i.test(videoUrl)) return "";

    const entry = { loading: true, dataUrl: "" };
    videoThumbnailCache.set(videoUrl, entry);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    let finished = false;
    let sampleTimes = [];
    let sampleIndex = 0;
    let bestFrame = null;

    const cleanup = () => {
        video.removeAttribute("src");
        video.load?.();
    };
    const succeed = (dataUrl) => {
        if (finished || !dataUrl) return;
        finished = true;
        entry.loading = false;
        entry.dataUrl = dataUrl;
        cleanup();
        requestMentionPreviewRefresh();
    };
    const fail = () => {
        if (finished) return;
        finished = true;
        entry.loading = false;
        entry.failed = true;
        entry.failedAt = Date.now();
        cleanup();
    };
    const measureFrame = (context, width, height) => {
        try {
            const data = context.getImageData(0, 0, width, height).data;
            let total = 0;
            let bright = 0;
            let count = 0;
            const stride = 4 * Math.max(1, Math.floor((width * height) / 1600));
            for (let index = 0; index < data.length; index += stride) {
                const luminance = (data[index] * 0.2126) + (data[index + 1] * 0.7152) + (data[index + 2] * 0.0722);
                total += luminance;
                if (luminance > 24) bright += 1;
                count += 1;
            }
            const average = count ? total / count : 0;
            const brightRatio = count ? bright / count : 0;
            return { score: average + brightRatio * 90, usable: average > 18 || brightRatio > 0.035 };
        } catch {
            return { score: 255, usable: true };
        }
    };
    const capture = () => {
        if (finished || !video.videoWidth || !video.videoHeight) return;
        try {
            const canvas = document.createElement("canvas");
            const scale = Math.min(1, 96 / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
            const context = canvas.getContext("2d");
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const quality = measureFrame(context, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
            if (!bestFrame || quality.score > bestFrame.score) bestFrame = { dataUrl, score: quality.score };
            if (quality.usable) succeed(dataUrl);
            else seekNextSample();
        } catch {
            fail();
        }
    };
    const captureDecodedFrame = () => {
        if (finished) return;
        if (typeof video.requestVideoFrameCallback === "function") video.requestVideoFrameCallback(capture);
        else setTimeout(capture, 80);
    };
    const seekNextSample = () => {
        if (finished) return;
        if (sampleIndex >= sampleTimes.length) {
            if (bestFrame?.dataUrl && bestFrame.score > 18) succeed(bestFrame.dataUrl);
            else fail();
            return;
        }
        const nextTime = sampleTimes[sampleIndex++];
        try {
            if (Math.abs(Number(video.currentTime || 0) - nextTime) < 0.015) captureDecodedFrame();
            else video.currentTime = nextTime;
        } catch {
            captureDecodedFrame();
        }
    };

    setTimeout(fail, 4500);
    video.addEventListener("loadedmetadata", () => {
        const duration = Number(video.duration);
        if (!Number.isFinite(duration) || duration <= 0) sampleTimes = [0];
        else {
            const end = Math.max(0, duration - 0.06);
            sampleTimes = Array.from(new Set([
                duration * 0.12,
                0.5,
                duration * 0.3,
                duration * 0.55,
                duration * 0.8,
            ].map((time) => Number(Math.min(end, Math.max(0, time)).toFixed(3)))));
        }
        seekNextSample();
    }, { once: true });
    video.addEventListener("seeked", captureDecodedFrame);
    video.addEventListener("error", fail, { once: true });
    video.src = videoUrl;
    video.load?.();
    return "";
}

function sourcePreviewUrl(node, mediaType) {
    if (!node) return "";
    if (mediaType === "audio") return "";
    if (mediaType === "image") {
        const currentImageUrl = mediaViewUrlFromWidgets(node, ["image", "file", "filename"]);
        if (currentImageUrl) return currentImageUrl;
    }
    const image = (node.imgs || []).find((item) => item?.src && !isLikelyVideoUrl(item.src));
    if (image?.src) return image.src;
    for (const widget of node.widgets || []) {
        const element = widget?.element;
        const img = element?.matches?.("img") ? element : element?.querySelector?.("img");
        if (img?.src) return img.src;
        const video = element?.matches?.("video") ? element : element?.querySelector?.("video");
        if (mediaType === "video" && video?.poster) return video.poster;
    }
    if (mediaType === "video") return getVideoFrameThumbnail(getNodeVideoSrc(node));
    const value = getWidget(node, "image")?.value;
    const filename = typeof value === "object" ? value?.filename : value;
    if (!filename) return "";
    const params = new URLSearchParams({ filename: String(filename), type: typeof value === "object" ? String(value.type || "input") : "input" });
    if (typeof value === "object" && value.subfolder) params.set("subfolder", String(value.subfolder));
    return `/view?${params.toString()}`;
}

function makeAudioIcon(className) {
    const image = document.createElement("img");
    image.className = className;
    image.alt = "";
    image.draggable = false;
    image.setAttribute("aria-hidden", "true");
    image.src = AUDIO_ICON_SVG;
    image.style.background = "transparent";
    return image;
}

function makeMentionThumb(option, menu = false) {
    const className = menu ? "h3-mention-menu-thumb" : "h3-mention-chip-thumb";
    if (option.type === "audio") {
        const audio = makeAudioIcon(className);
        audio.dataset.previewUrl = "";
        audio.dataset.mediaType = "audio";
        return audio;
    }
    if (option.previewUrl) {
        const image = document.createElement("img");
        image.className = className;
        image.alt = "";
        image.draggable = false;
        image.src = option.previewUrl;
        image.dataset.previewUrl = option.previewUrl;
        image.dataset.mediaType = option.type || "image";
        image.addEventListener("error", () => image.replaceWith(makeMentionThumb({ ...option, previewUrl: "" }, menu)), { once: true });
        return image;
    }
    const icon = document.createElement("span");
    icon.className = `${className} is-${option.type || "image"}`;
    icon.setAttribute("aria-hidden", "true");
    icon.dataset.previewUrl = "";
    icon.dataset.mediaType = option.type || "image";
    return icon;
}

function makeMentionChip(option) {
    const chip = document.createElement("span");
    chip.className = `h3-mention-chip${option.pending ? " is-pending" : option.unresolved ? " is-unresolved" : ""}`;
    chip.classList.toggle("is-disabled", Boolean(option.disabled));
    chip.contentEditable = "false";
    chip.dataset.token = option.token || option.tag || "";
    chip.dataset.tag = option.disabled ? "" : option.tag || option.token || "";
    chip.dataset.label = option.label || "";
    chip.dataset.fullLabel = option.fullLabel || option.label || "";
    chip.dataset.filename = option.filename || "";
    chip.dataset.mediaType = option.type || "image";
    chip.dataset.referenceMode = option.referenceMode || "index";
    chip.dataset.ordinal = Number(option.ordinal) || "";
    chip.dataset.libraryOrdinal = Number(option.libraryOrdinal) || "";
    chip.dataset.mediaIndex = Number(option.mediaIndex) || "";
    chip.dataset.sourceId = option.sourceId != null ? String(option.sourceId) : "";
    chip.dataset.sourceSlot = String(option.sourceSlot || 0);
    chip.dataset.previewUrl = option.previewUrl || "";
    chip.dataset.pendingReference = option.pending ? "true" : "";
    chip.title = option.disabled ? `${TEXT.mediaLoaderDisabled}: ${option.fullLabel || option.label || ""}` : option.pending
        ? (ZH_BROWSER ? "\u7b49\u5f85\u8fde\u63a5\u5bf9\u5e94\u5e8f\u53f7\u7684\u5a92\u4f53\u7d20\u6750" : "Waiting for media with the matching index")
        : option.unresolved
            ? (ZH_BROWSER ? "\u5df2\u65ad\u5f00\uff1a\u8bf7\u91cd\u65b0\u8fde\u63a5\u6216\u5220\u9664\u8be5\u5f15\u7528" : "Disconnected: reconnect or remove this reference")
        : (option.fullLabel || option.label || "");
    const label = document.createElement("span");
    label.className = "h3-mention-chip-label";
    label.textContent = `@${option.label || ""}`;
    chip.append(makeMentionThumb(option), label);
    chip.addEventListener("pointerdown", (event) => {
        if (event.target?.closest?.(".h3-mention-chip-label")) return;
        event.preventDefault();
        event.stopPropagation();
        const selection = window.getSelection?.();
        if (!selection) return;
        const range = document.createRange();
        const before = event.clientX < chip.getBoundingClientRect().left + chip.getBoundingClientRect().width / 2;
        before ? range.setStartBefore(chip) : range.setStartAfter(chip);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
    });
    return chip;
}

function isDialogueBlock(node) {
    return node?.nodeType === Node.ELEMENT_NODE && node.classList?.contains(DIALOGUE_CLASS);
}

function dialogueBlockText(block) {
    return editorText(block);
}

function makeDialogueBlock(value = "") {
    const block = document.createElement("span");
    block.className = DIALOGUE_CLASS;
    block.spellcheck = false;
    block.dataset.dialogue = "true";
    appendTextWithBreaks(block, value);
    if (!String(value || "")) block.append(makeCaretSentinel());
    return block;
}

function ensureDialogueInnerCaret(block) {
    if (!block || dialogueBlockText(block)) return;
    if (![...(block.childNodes || [])].some((node) => isCaretSentinelText(node))) {
        block.append(makeCaretSentinel());
    }
}

function appendDialogueBlock(container, value = "") {
    container.append(makeCaretSentinel(), makeDialogueBlock(value), makeCaretSentinel());
}

function appendPromptTextWithDialogueBlocks(container, value) {
    const source = String(value || "");
    const pattern = /<d>([\s\S]*?)<\/d>/gi;
    let cursor = 0;
    let match;
    while ((match = pattern.exec(source))) {
        appendTextWithBreaks(container, source.slice(cursor, match.index));
        appendDialogueBlock(container, match[1]);
        cursor = match.index + match[0].length;
    }
    appendTextWithBreaks(container, source.slice(cursor));
}

function promptViewMode(node) {
    return String(node?.properties?.[PROMPT_VIEW_PROP] || PROMPT_VIEW_STRUCTURED) === PROMPT_VIEW_RAW
        ? PROMPT_VIEW_RAW
        : PROMPT_VIEW_STRUCTURED;
}

function isRawPromptMode(node) {
    return promptViewMode(node) === PROMPT_VIEW_RAW;
}

function setPromptViewMode(node, mode) {
    if (!node) return;
    node.properties ||= {};
    node.properties[PROMPT_VIEW_PROP] = mode === PROMPT_VIEW_RAW ? PROMPT_VIEW_RAW : PROMPT_VIEW_STRUCTURED;
}

function promptMentionTag(type, ordinal) {
    const mediaType = String(type || "image").toLowerCase();
    const index = Number(ordinal);
    if (!Number.isFinite(index) || index <= 0) return "";
    if (mediaType === "image") return "<Picture " + index + ">";
    if (mediaType === "video") return "<Video " + index + ">";
    if (mediaType === "audio") return "<Audio " + index + ">";
    return "";
}

function promptTextFromPart(part) {
    if (part?.type === "dialogue") return "<d>" + String(part.text || "") + "</d>";
    if (part?.type !== "mention") return String(part?.text || "");
    if (Number(part.libraryOrdinal) > 0) {
        return promptMentionTag(part.mediaType, Number(part.ordinal) || Number(part.libraryOrdinal)) || "";
    }
    return String(part.tag || part.token || promptMentionTag(part.mediaType, part.ordinal) || "");
}

function promptDocTextFromParts(parts) {
    return (Array.isArray(parts) ? parts : []).map((part) => promptTextFromPart(part)).join("");
}

function promptPartsFromText(node, value, includeDisabled = false) {
    const text = String(value || "");
    const parts = [];
    const pushText = (chunk) => {
        const next = String(chunk || "");
        if (!next) return;
        if (parts.at(-1)?.type === "text") parts[parts.length - 1].text += next;
        else parts.push({ type: "text", text: next });
    };
    let plainStart = 0;
    let cursor = 0;
    const candidates = pastedMentionCandidates(node, includeDisabled);
    while (cursor < text.length) {
        const dialogueMatch = !isImageNode(node) && text.slice(cursor).match(/^<d>([\s\S]*?)<\/d>/i);
        const match = dialogueMatch ? {
            raw: dialogueMatch[0],
            kind: "dialogue",
            text: dialogueMatch[1] || "",
        } : pastedOfficialMediaTagMatch(node, text, cursor)
            || candidates.find((candidate) => text.slice(cursor, cursor + candidate.raw.length).toLocaleLowerCase() === candidate.raw.toLocaleLowerCase());
        if (!match) {
            cursor += 1;
            continue;
        }
        if (plainStart < cursor) pushText(text.slice(plainStart, cursor));
        if (match.kind === "dialogue") {
            parts.push({ type: "dialogue", text: match.text });
            cursor += match.raw.length;
            plainStart = cursor;
            continue;
        }
        const option = match.option || {};
        parts.push({
            type: "mention",
            token: match.raw || option.token || "",
            tag: option.tag || match.raw || option.token || "",
            label: option.label || "",
            fullLabel: option.fullLabel || option.label || "",
            filename: option.filename || "",
            mediaType: option.type || "image",
            referenceMode: option.referenceMode || referenceMentionMode(node),
            ordinal: Number(option.ordinal) || null,
            libraryOrdinal: Number(option.libraryOrdinal) || null,
            mediaIndex: Number(option.mediaIndex) || null,
            sourceId: option.sourceId != null ? Number(option.sourceId) : null,
            sourceSlot: Number(option.sourceSlot) || 0,
            previewUrl: option.previewUrl || "",
            unresolved: Boolean(option.unresolved),
            pending: Boolean(option.pending),
        });
        cursor += match.raw.length;
        plainStart = cursor;
    }
    if (plainStart < text.length) pushText(text.slice(plainStart));
    return parts;
}

function serializeRawPromptDoc(node, editor) {
    let text = "";
    const parts = [];
    const pushText = (value) => {
        const next = String(value || "").replaceAll(CARET_SENTINEL, "");
        if (!next) return;
        text += next;
    };
    const visit = (item) => {
        if (item.nodeType === Node.TEXT_NODE) {
            pushText(item.textContent);
            return;
        }
        if (item.nodeType !== Node.ELEMENT_NODE) return;
        if (isDialogueBlock(item)) {
            const dialogue = dialogueBlockText(item);
            text += `<d>${dialogue}</d>`;
            return;
        }
        if (isMentionChip(item)) {
            text += String(item.dataset.tag || item.dataset.token || "");
            return;
        }
        if (item.tagName === "BR") {
            text += "\n";
            return;
        }
        for (const child of item.childNodes || []) visit(child);
    };
    for (const child of editor.childNodes || []) visit(child);
    return {
        version: 1,
        text,
        parts: promptPartsFromText(node, text, true),
    };
}

function appendRawPromptText(container, value) {
    appendTextWithBreaks(container, String(value || ""));
}

function promptSlots(node) {
    const properties = node?.properties;
    if (!properties) return null;
    let slots = properties[PROMPT_SLOTS_PROP];
    if (!Array.isArray(slots) || !slots.length) {
        slots = [{ id: 1, name: "", original: null, optimized: null }];
        properties[PROMPT_SLOTS_PROP] = slots;
        properties[PROMPT_ACTIVE_SLOT_PROP] = 1;
    }
    return slots;
}

function activeSlotId(node) {
    const slots = promptSlots(node);
    if (!slots) return 1;
    const stored = Number(node.properties[PROMPT_ACTIVE_SLOT_PROP]);
    const found = slots.find((slot) => Number(slot?.id) === stored);
    return found ? Number(found.id) : Number(slots[0].id);
}

function activeSlot(node) {
    const slots = promptSlots(node);
    if (!slots) return null;
    const id = activeSlotId(node);
    return slots.find((slot) => Number(slot?.id) === id) || slots[0];
}

function promptSourceMode(node) {
    return String(node?.properties?.[PROMPT_SOURCE_PROP] || PROMPT_SOURCE_ORIGINAL) === PROMPT_SOURCE_OPTIMIZED
        ? PROMPT_SOURCE_OPTIMIZED
        : PROMPT_SOURCE_ORIGINAL;
}

function setPromptSourceMode(node, source) {
    if (!node) return;
    node.properties ||= {};
    node.properties[PROMPT_SOURCE_PROP] = source === PROMPT_SOURCE_OPTIMIZED ? PROMPT_SOURCE_OPTIMIZED : PROMPT_SOURCE_ORIGINAL;
}

function setActiveSlotId(node, id) {
    const slots = promptSlots(node);
    if (!slots) return;
    node.properties ||= {};
    node.properties[PROMPT_ACTIVE_SLOT_PROP] = slots.some((slot) => Number(slot?.id) === Number(id)) ? Number(id) : Number(slots[0].id);
}

function getSlotDoc(slot, source) {
    if (!slot) return null;
    return source === PROMPT_SOURCE_OPTIMIZED ? slot.optimized : slot.original;
}

function setSlotDoc(slot, source, doc) {
    if (!slot) return;
    if (source === PROMPT_SOURCE_OPTIMIZED) slot.optimized = doc;
    else slot.original = doc;
}

function docHasContent(doc) {
    return Boolean(doc && (String(doc.text || "").trim() || (Array.isArray(doc.parts) && doc.parts.length)));
}

function slotDocHasContent(slot, source) {
    return docHasContent(getSlotDoc(slot, source));
}

function activePromptDoc(node) {
    const slot = activeSlot(node);
    if (!slot) return null;
    return getSlotDoc(slot, promptSourceMode(node));
}

// 编辑器此刻显示的是"回退内容"（当前容器为空，显示的是别处内容）还是自己的内容。
// 回退态下只要 DOM 没被改动，blur/保存/切换这些过路 sync 绝不能落盘，否则会把别槽内容写进空容器
// （槽内容互相污染的根因）。但"没改动"必须靠内容比对判定，不能只看一个布尔标记：
// 粘贴、回车换行、#/~ 插入、引用 chip 插入、边界退格这些路径都会 preventDefault 自己改 DOM，
// 不产生 input 事件；若仅靠 input 清标记，这些改动会一直被当成"回退内容"丢掉，切走即丢（2026-11-28 用户报的正是此 bug）。
function isEditorShowingFallback(node) {
    return Boolean(node?.__h3EditorFallback);
}

function normalizeFallbackText(value) {
    // 只抹掉编辑器注入的噪声（零宽占位、加粗用的 nbsp），换行/空格差异必须保留：
    // 用户"只按了一个回车"也是真改动，trim 掉会把它当成没动过，白改一次。
    return String(value ?? "")
        .replaceAll("\u200B", "")
        .replaceAll(CARET_SENTINEL, "")
        .replace(/\u00A0/g, " ");
}

// DOM 是否已经偏离"当初填进去的回退内容"：偏离 = 用户真的改了，必须落盘。
function editorContentDiffersFromFallback(node, editor) {
    if (!editor) return false;
    const baseline = normalizeFallbackText(node?.__h3EditorFallbackBaseline);
    let text = "";
    try {
        text = promptDocTextFromParts(serializeEditorDoc(editor).parts);
    } catch {
        return true;
    }
    return normalizeFallbackText(text) !== baseline;
}

function clearEditorFallbackFlag(node) {
    if (!node) return;
    if (node.__h3EditorFallback) node.__h3EditorFallback = false;
    node.__h3EditorFallbackBaseline = null;
}

function storeActivePromptDoc(node, doc) {
    const slot = activeSlot(node);
    if (slot) setSlotDoc(slot, promptSourceMode(node), doc);
    if (promptSourceMode(node) === PROMPT_SOURCE_ORIGINAL) {
        node.properties ||= {};
        node.properties[PROMPT_DOC_PROP] = doc;
    }
}

function syncPromptWidgetFallback(node) {
    const widget = getWidget(node, "prompt");
    if (!widget) return;
    const slot = activeSlot(node);
    const source = promptSourceMode(node);
    const doc = getSlotDoc(slot, source);
    let text = "";
    let fallback = false;
    if (doc && String(doc.text || "").length) {
        text = Array.isArray(doc.parts) ? promptDocTextFromParts(doc.parts) : String(doc.text || "");
    } else if (source === PROMPT_SOURCE_OPTIMIZED) {
        const originalDoc = slot?.original;
        if (originalDoc) {
            text = Array.isArray(originalDoc.parts) ? promptDocTextFromParts(originalDoc.parts) : String(originalDoc.text || "");
        }
        fallback = true;
    } else {
        fallback = true;
    }
    widget.value = text;
    if (widget._state) widget._state.value = text;
    node.__h3EditorFallback = fallback;
    // 记下回退时实际填进编辑器的文本，作为"用户是否改过"的比对基准（见 editorContentDiffersFromFallback）。
    node.__h3EditorFallbackBaseline = fallback ? text : null;
}

function migrateLegacyPromptSlots(node) {
    const properties = node?.properties;
    if (!properties) return;
    // slots 已存在 = 新版数据，镜像只是给旧版工具看的兼容投影，绝不能反向灌回（否则陈旧镜像污染空槽）。
    if (Array.isArray(properties[PROMPT_SLOTS_PROP]) && properties[PROMPT_SLOTS_PROP].length) {
        syncLegacyPromptMirror(node);
        return;
    }
    const slots = promptSlots(node);
    if (!slots) return;
    const first = slots[0];
    let migrated = false;
    if (properties[PROMPT_DOC_PROP] && !first.original) {
        first.original = clonePromptDoc(properties[PROMPT_DOC_PROP]);
        migrated = true;
    }
    if (properties[PROMPT_OPTIMIZED_DOC_PROP] && !first.optimized) {
        first.optimized = clonePromptDoc(properties[PROMPT_OPTIMIZED_DOC_PROP]);
        migrated = true;
    }
    if (!first.original && properties[PROMPT_DOC_PROP]) {
        first.original = clonePromptDoc(properties[PROMPT_DOC_PROP]);
        migrated = true;
    }
    if (migrated) {
        if (!properties[PROMPT_SOURCE_PROP]) {
            properties[PROMPT_SOURCE_PROP] = first.optimized ? PROMPT_SOURCE_OPTIMIZED : PROMPT_SOURCE_ORIGINAL;
        }
        syncLegacyPromptMirror(node);
    }
}

function syncLegacyPromptMirror(node) {
    const properties = node?.properties;
    const slot = activeSlot(node);
    if (!properties || !slot) return;
    // 无条件镜像：激活槽原文为空也要写入空 doc，否则残留上一激活槽的陈旧镜像，
    // 保存后重新加载时 migrateLegacyPromptSlots 会把陈旧内容灌进空槽（删激活槽内容串进槽 1 的根因）。
    properties[PROMPT_DOC_PROP] = slot.original ? clonePromptDoc(slot.original) : { version: 1, text: "", parts: [] };
}

function serializeEditorDoc(editor) {
    const node = editorPromptNode(editor);
    if (isRawPromptMode(node)) {
        const current = activePromptDoc(node);
        if (!node?.__h3RawPromptNeedsSync && current) return clonePromptDoc(current);
        return serializeRawPromptDoc(node, editor);
    }
    const parts = [];
    const pushText = (text) => {
        const value = String(text || "").replaceAll("\u200B", "");
        if (!value) return;
        if (parts.at(-1)?.type === "text") parts[parts.length - 1].text += value;
        else parts.push({ type: "text", text: value });
    };
    const visit = (item) => {
        if (item.nodeType === Node.TEXT_NODE) {
            pushText(item.textContent);
            return;
        }
        if (item.nodeType !== Node.ELEMENT_NODE) return;
        if (isDialogueBlock(item)) {
            const text = dialogueBlockText(item);
            parts.push({ type: "dialogue", text });
            return;
        }
        if (item.classList?.contains("h3-mention-chip")) {
            parts.push({
                type: "mention",
                token: item.dataset.token || "",
                tag: item.dataset.tag || item.dataset.token || "",
                label: item.dataset.label || "",
                fullLabel: item.dataset.fullLabel || item.dataset.label || "",
                filename: item.dataset.filename || "",
                mediaType: item.dataset.mediaType || "image",
                referenceMode: item.dataset.referenceMode || "index",
                ordinal: Number(item.dataset.ordinal) || null,
                libraryOrdinal: Number(item.dataset.libraryOrdinal) || null,
                mediaIndex: Number(item.dataset.mediaIndex) || null,
                sourceId: item.dataset.sourceId ? Number(item.dataset.sourceId) : null,
                sourceSlot: Number(item.dataset.sourceSlot) || 0,
                previewUrl: item.dataset.previewUrl || "",
            });
            return;
        }
        if (item.tagName === "BR") {
            pushText("\n");
            return;
        }
        const block = ["DIV", "P"].includes(item.tagName);
        if (block && parts.length && !(parts.at(-1)?.type === "text" && parts.at(-1).text.endsWith("\n"))) pushText("\n");
        for (const child of item.childNodes || []) visit(child);
    };
    for (const child of editor.childNodes || []) visit(child);
    return {
        version: 1,
        text: promptDocTextFromParts(parts),
        parts,
    };
}

function appendTextWithBreaks(container, value) {
    String(value || "").split("\n").forEach((part, index) => {
        if (index) container.append(document.createElement("br"));
        if (part) container.append(document.createTextNode(part));
    });
}

function renderEditorFromNode(node, force = false) {
    const editor = node?.__h3Editor;
    const widget = getWidget(node, "prompt");
    if (!editor || !widget || (document.activeElement === editor && !force)) return;
    const doc = activePromptDoc(node);
    editor.textContent = "";
    const raw = isRawPromptMode(node);
    editor.classList.toggle("is-raw", raw);
    node.__h3EditorWrap?.classList?.toggle("is-raw", raw);
    if (raw) {
        closeMentionMenu(node);
        appendRawPromptText(editor, Array.isArray(doc?.parts) ? promptDocTextFromParts(doc.parts) : String(doc?.text ?? widget.value ?? ""));
        return;
    }
    if (!Array.isArray(doc?.parts)) {
        if (isImageNode(node)) appendTextWithBreaks(editor, String(widget.value || ""));
        else appendPromptTextWithDialogueBlocks(editor, String(widget.value || ""));
        return;
    }
    const loaderOptions = mediaLoaderReferenceOptions(node);
    const live = loaderOptions || mentionOptions(node);
    for (const part of doc.parts) {
        if (part?.type === "dialogue") {
            if (isImageNode(node)) appendTextWithBreaks(editor, `<d>${String(part.text || "")}</d>`);
            else appendDialogueBlock(editor, String(part.text || ""));
            continue;
        }
        if (part?.type !== "mention") {
            appendTextWithBreaks(editor, part?.text || "");
            continue;
        }
        const currentMode = referenceMentionMode(node);
        const partSourceId = part.sourceId != null && Number.isFinite(Number(part.sourceId)) ? Number(part.sourceId) : null;
        const partOrdinal = Number(part.ordinal) || null;
        const reference = {
            mediaType: part.mediaType || "image",
            ordinal: partOrdinal,
            libraryOrdinal: part.libraryOrdinal,
            sourceId: partSourceId,
            sourceSlot: Number(part.sourceSlot) || 0,
            filename: part.filename || "",
            fullLabel: part.fullLabel || "",
        };
        const option = findMentionOption(live, reference, currentMode)
            || ((loaderOptions || Number(part.libraryOrdinal) > 0)
                ? pendingMediaLoaderMention(reference, currentMode) : null);
        editor.append(makeMentionChip({
            type: part.mediaType || option?.type || "image",
            token: option?.token || part.token || option?.tag || "",
            tag: option?.tag || part.tag || part.token || "",
            label: option?.label || part.label || part.token || "",
            fullLabel: option?.fullLabel || part.fullLabel || part.label || part.token || "",
            filename: option?.filename ?? part.filename ?? "",
            referenceMode: currentMode,
            ordinal: option?.ordinal ?? part.ordinal,
            libraryOrdinal: option?.libraryOrdinal ?? part.libraryOrdinal,
            sourceId: option?.sourceId ?? part.sourceId,
            sourceSlot: option?.sourceSlot ?? part.sourceSlot ?? 0,
            previewUrl: option?.previewUrl || "",
            unresolved: !option || Boolean(option.unresolved),
            disabled: Boolean(option?.disabled),
            pending: Boolean(option?.pending) || (!option && partSourceId == null && partOrdinal != null),
        }));
    }
}

function syncPromptFromEditor(node, markDirty = true) {
    const editor = node?.__h3Editor;
    const widget = getWidget(node, "prompt");
    if (!editor || !widget || node.__h3EditorSyncing) return;
    // 回退显示态（当前容器为空、屏幕上是别处内容）且 DOM 未被改动 → 禁止落盘，防跨容器污染。
    // 改过就解除回退态照常写入：粘贴/换行/插入引用等路径不触发 input，这里是它们唯一的落盘机会。
    let fallbackResolved = false;
    if (isEditorShowingFallback(node)) {
        if (!editorContentDiffersFromFallback(node, editor)) return;
        clearEditorFallbackFlag(node);
        fallbackResolved = true;
    }
    node.__h3EditorSyncing = true;
    try {
        const doc = serializeEditorDoc(editor);
        widget.value = doc.text;
        if (widget._state) widget._state.value = doc.text;
        storeActivePromptDoc(node, doc);
        syncModeWidgets(node);
        if (isRawPromptMode(node)) node.__h3RawPromptNeedsSync = false;
        syncSegmentSummary(node);
        if (markDirty) {
            node.setDirtyCanvas?.(true, true);
            app.graph?.setDirtyCanvas?.(true, true);
            app.graph?.change?.();
        }
    } finally {
        node.__h3EditorSyncing = false;
    }
    // 空容器刚被写上内容 → 刷新"优化后"的 is-empty 弱化样式。
    if (fallbackResolved) syncPromptSourceButton(node);
}

function clonePromptDoc(doc) {
    const source = doc && typeof doc === "object" ? doc : {};
    return {
        version: 1,
        text: String(source.text || ""),
        parts: Array.isArray(source.parts) ? source.parts.map((part) => ({ ...part })) : [],
    };
}

function promptDocKey(doc) {
    return JSON.stringify(clonePromptDoc(doc));
}

function editorPromptNode(editor) {
    return editor?.__h3PromptNode || null;
}

function editorFromEvent(event) {
    const target = event?.target;
    if (target?.closest) {
        const editor = target.closest(".h3-prompt-editor");
        if (editor) return editor;
    }
    const active = typeof document !== "undefined" ? document.activeElement : null;
    return active?.closest?.(".h3-prompt-editor") || activePromptNode?.__h3Editor || null;
}

function isPromptUndoRedoEvent(event) {
    if (!(event?.ctrlKey || event?.metaKey)) return false;
    const key = String(event.key || "").toLowerCase();
    const code = String(event.code || "");
    return key === "z" || key === "y" || code === "KeyZ" || code === "KeyY";
}

function ensurePromptHistory(node) {
    const editor = node?.__h3Editor;
    if (!editor) return null;
    if (node.__h3PromptHistory) return node.__h3PromptHistory;
    const doc = clonePromptDoc(serializeEditorDoc(editor));
    node.__h3PromptHistory = {
        undo: [{ doc }],
        redo: [],
        lastKey: promptDocKey(doc),
        applying: false,
    };
    return node.__h3PromptHistory;
}

function resetPromptHistory(node) {
    node.__h3PromptHistory = null;
    ensurePromptHistory(node);
}

function pushPromptHistory(node) {
    const history = ensurePromptHistory(node);
    const editor = node?.__h3Editor;
    if (!history || !editor || history.applying) return;
    const doc = clonePromptDoc(serializeEditorDoc(editor));
    const key = promptDocKey(doc);
    if (key === history.lastKey) return;
    history.undo.push({ doc });
    if (history.undo.length > PROMPT_HISTORY_LIMIT) history.undo.shift();
    history.redo = [];
    history.lastKey = key;
}

function setEditorCaretAtEnd(editor) {
    if (!editor) return;
    const selection = window.getSelection?.();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
}

function applyPromptHistoryEntry(node, entry) {
    const history = node?.__h3PromptHistory;
    const editor = node?.__h3Editor;
    const widget = getWidget(node, "prompt");
    if (!history || !editor || !entry?.doc || !widget) return false;
    history.applying = true;
    try {
        const doc = clonePromptDoc(entry.doc);
        storeActivePromptDoc(node, doc);
        widget.value = doc.text;
        if (widget._state) widget._state.value = doc.text;
        renderEditorFromNode(node, true);
        syncPromptFromEditor(node, false);
        history.lastKey = promptDocKey(doc);
    } finally {
        history.applying = false;
    }
    closeMentionMenu(node);
    editor.focus();
    setEditorCaretAtEnd(editor);
    return true;
}

function handlePromptHistoryKeydown(node, event) {
    if (!isPromptUndoRedoEvent(event)) return false;
    event.preventDefault?.();
    event.stopPropagation?.();
    event.stopImmediatePropagation?.();
    const history = ensurePromptHistory(node);
    if (!history) return true;
    const key = String(event.key || "").toLowerCase();
    const isRedo = key === "y" || String(event.code || "") === "KeyY" || (key === "z" && event.shiftKey);
    if (isRedo) {
        const entry = history.redo.pop();
        if (!entry) return true;
        history.undo.push(entry);
        applyPromptHistoryEntry(node, entry);
        return true;
    }
    if (history.undo.length <= 1) return true;
    const current = history.undo.pop();
    if (current) history.redo.push(current);
    applyPromptHistoryEntry(node, history.undo[history.undo.length - 1]);
    return true;
}

function handlePromptUndoRedoCapture(event) {
    if (!isPromptUndoRedoEvent(event)) return;
    const node = editorPromptNode(editorFromEvent(event));
    if (node && !node.__h3PromptComposing) {
        pushPromptHistory(node);
        handlePromptHistoryKeydown(node, event);
    }
}

function handlePromptHistoryBeforeInputCapture(event) {
    if (event?.inputType !== "historyUndo" && event?.inputType !== "historyRedo") return;
    const node = editorPromptNode(editorFromEvent(event));
    if (!node || node.__h3PromptComposing) return;
    const isRedo = event.inputType === "historyRedo";
    pushPromptHistory(node);
    handlePromptHistoryKeydown(node, {
        ctrlKey: true,
        metaKey: false,
        shiftKey: isRedo,
        key: isRedo ? "y" : "z",
        code: isRedo ? "KeyY" : "KeyZ",
        preventDefault: () => event.preventDefault?.(),
        stopPropagation: () => event.stopPropagation?.(),
        stopImmediatePropagation: () => event.stopImmediatePropagation?.(),
    });
}

function ensurePromptUndoRedoShield() {
    if (globalThis.__H3_PROMPT_UNDO_SHIELD_INSTALLED || typeof window === "undefined") return;
    globalThis.__H3_PROMPT_UNDO_SHIELD_INSTALLED = true;
    globalThis.__H3_PROMPT_UNDO_VERSION = PROMPT_UNDO_VERSION;
    window.addEventListener("keydown", handlePromptUndoRedoCapture, true);
    window.addEventListener("pointerdown", (event) => {
        const editor = event?.target?.closest?.(".h3-prompt-editor");
        activePromptNode = editorPromptNode(editor);
    }, true);
    document.addEventListener("focusin", (event) => {
        const editor = event?.target?.closest?.(".h3-prompt-editor");
        activePromptNode = editorPromptNode(editor);
    }, true);
    document.addEventListener("beforeinput", handlePromptHistoryBeforeInputCapture, true);
}

function patchLiteGraphPromptProcessKey() {
    if (globalThis.__H3_PROMPT_PROCESS_KEY_PATCHED || !globalThis.LGraphCanvas?.prototype) return;
    const proto = globalThis.LGraphCanvas.prototype;
    const originalProcessKey = proto.processKey;
    if (typeof originalProcessKey !== "function") return;
    globalThis.__H3_PROMPT_PROCESS_KEY_PATCHED = true;
    proto.processKey = function processKeyH3PromptEditorShield(event) {
        const node = editorPromptNode(editorFromEvent(event));
        if (node && isPromptUndoRedoEvent(event)) {
            pushPromptHistory(node);
            handlePromptHistoryKeydown(node, event);
            return;
        }
        return originalProcessKey.apply(this, arguments);
    };
}

function preparePromptEditorForUndo(editor) {
    if (!editor) return;
    if (editor.__h3UndoPrepared && editor.dataset?.h3UndoVersion === PROMPT_UNDO_VERSION) return;
    editor.setAttribute("data-h3-undo-version", PROMPT_UNDO_VERSION);
    try {
        Object.defineProperty(editor, "type", {
            value: "textarea",
            configurable: true,
        });
    } catch {
        editor.type = "textarea";
    }
    editor.__h3UndoPrepared = true;
}

function getMentionRange(editor) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return null;
    const caret = selection.getRangeAt(0);
    if (!editor.contains(caret.startContainer)) return null;
    if (caret.startContainer.parentElement?.closest?.(`.${DIALOGUE_CLASS}`)) return null;
    // Mention chips are contentEditable=false elements whose visible text also
    // contains an "@". Reading cloneContents().textContent therefore made a
    // normal character typed after an existing chip look like an active @ query.
    // Build a small editable-text stream instead, treating chips and line breaks
    // as hard boundaries.
    const units = [];
    const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            if (!node.parentElement?.closest?.(".h3-mention-chip")) units.push({ kind: "text", node });
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (isDialogueBlock(node)) {
            units.push({ kind: "dialogue", node });
            return;
        }
        if (node.classList?.contains("h3-mention-chip")) {
            units.push({ kind: "chip", node });
            return;
        }
        if (node.tagName === "BR") {
            units.push({ kind: "break", node });
            return;
        }
        for (const child of node.childNodes || []) visit(child);
    };
    visit(editor);

    if (caret.startContainer.nodeType !== Node.TEXT_NODE) return null;
    const currentIndex = units.findIndex((unit) => unit.kind === "text" && unit.node === caret.startContainer);
    if (currentIndex < 0) return null;

    const selected = [];
    for (let index = currentIndex; index >= 0; index -= 1) {
        const unit = units[index];
        if (unit.kind !== "text") break;
        const end = index === currentIndex ? caret.startOffset : (unit.node.textContent || "").length;
        selected.unshift({ unit, text: (unit.node.textContent || "").slice(0, end) });
    }
    const before = selected.map((entry) => entry.text).join("");
    const match = before.match(/@[^@\n]*$/);
    if (!match) return null;

    const targetStart = before.length - match[0].length;
    let offset = 0;
    const range = document.createRange();
    for (const entry of selected) {
        const next = offset + entry.text.length;
        if (targetStart <= next) {
            range.setStart(entry.unit.node, Math.max(0, targetStart - offset));
            break;
        }
        offset = next;
    }
    range.setEnd(caret.startContainer, caret.startOffset);
    return { range, query: match[0].slice(1) };
}

function closeMentionMenu(node) {
    const menu = node?.__h3MentionMenu;
    menu?.element?.remove?.();
    if (node) node.__h3MentionMenu = null;
}

function dialogueBlockAtSelection(editor) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount) return null;
    const container = selection.getRangeAt(0).startContainer;
    const element = container.nodeType === Node.ELEMENT_NODE ? container : container.parentElement;
    const block = element?.closest?.(`.${DIALOGUE_CLASS}`);
    return block && editor.contains(block) ? block : null;
}

function dialogueBoundary(block, side) {
    if (!block?.parentNode) return null;
    const sibling = side === "before" ? block.previousSibling : block.nextSibling;
    if (isCaretSentinelText(sibling)) return sibling;
    const marker = makeCaretSentinel();
    block.parentNode.insertBefore(marker, side === "before" ? block : block.nextSibling);
    return marker;
}

function setCaretAtEndOfNode(node) {
    if (!node) return;
    const selection = window.getSelection?.();
    if (!selection) return;
    const range = document.createRange();
    let target = node;
    while (target?.lastChild) target = target.lastChild;
    if (target?.nodeType === Node.TEXT_NODE) {
        range.setStart(target, target.textContent.length);
    } else if (target?.parentNode && target !== node) {
        range.setStartAfter(target);
    } else {
        range.setStart(node, node.childNodes.length);
    }
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
}

function exitDialogueBlock(node, editor, block) {
    const marker = dialogueBoundary(block, "after");
    if (!marker) return false;
    const text = String(marker.textContent || "");
    const index = text.indexOf(CARET_SENTINEL);
    editor.focus({ preventScroll: true });
    setCaretAtNode(marker, index >= 0 ? index + CARET_SENTINEL.length : text.length);
    closeMentionMenu(node);
    return true;
}

function insertDialogueBlockAtSelection(node, editor) {
    if (isImageNode(node)) return false;
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !editor) return false;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return false;
    if (dialogueBlockAtSelection(editor)) return false;
    range.deleteContents();
    const before = makeCaretSentinel();
    const block = makeDialogueBlock("");
    const after = makeCaretSentinel();
    const fragment = document.createDocumentFragment();
    fragment.append(before, block, after);
    range.insertNode(fragment);
    editor.focus({ preventScroll: true });
    setCaretAtEndOfNode(block);
    closeMentionMenu(node);
    return true;
}

function insertSegmentDividerAtSelection(node, editor) {
    // The selected-video context can also be segmented by time/frame.  Keep
    // the shortcut disabled for whole-video mode, where `---` is ordinary
    // prompt text, but allow the same structured-editor shortcut as Context
    // Segments when multiple candidate-video segments are active.
    if (!isSegmentMode(node) && !isSelectedVideoContextSegmented(node)) return false;
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !editor) return false;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return false;
    range.deleteContents();
    const divider = document.createTextNode("\n---\n");
    range.insertNode(divider);
    range.setStartAfter(divider);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    editor.focus({ preventScroll: true });
    closeMentionMenu(node);
    return true;
}

function findDialogueAcrossWhitespace(start, root, direction) {
    let current = start;
    const skipped = [];
    while (current) {
        if (isDialogueBlock(current)) return { block: current, skipped };
        if (isIgnorableTextNode(current)) {
            skipped.push(current);
            current = adjacentLeaf(current, root, direction);
            continue;
        }
        return null;
    }
    return null;
}

function deleteLastDialogueContent(block) {
    const leaves = [];
    const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            leaves.push(node);
            return;
        }
        if (node.nodeType === Node.ELEMENT_NODE && node.tagName === "BR") {
            leaves.push(node);
            return;
        }
        for (const child of node.childNodes || []) visit(child);
    };
    for (const child of block.childNodes || []) visit(child);
    for (let index = leaves.length - 1; index >= 0; index -= 1) {
        const leaf = leaves[index];
        if (leaf.nodeType === Node.TEXT_NODE) {
            if (deleteLastVisibleChar(leaf)) {
                setCaretAtEndOfNode(block);
                return true;
            }
            if (!leaf.textContent) leaf.remove();
            continue;
        }
        if (leaf.nodeType === Node.ELEMENT_NODE && leaf.tagName === "BR") {
            const next = leaf.nextSibling;
            leaf.remove();
            if (isOnlyCaretSentinelText(next)) next.remove();
            setCaretAtEndOfNode(block);
            return true;
        }
    }
    ensureDialogueInnerCaret(block);
    setCaretAtEndOfNode(block);
    return false;
}

function removeDialogueBlock(block) {
    if (!block?.parentNode) return false;
    const parent = block.parentNode;
    const before = block.previousSibling;
    const after = block.nextSibling;
    let marker = isCaretSentinelText(before) ? before : null;
    if (!marker) {
        marker = makeCaretSentinel();
        parent.insertBefore(marker, block);
    }
    block.remove();
    if (after !== marker && isOnlyCaretSentinelText(after)) after.remove();
    setCaretAtNode(marker, marker.textContent.length);
    return true;
}

function backspaceDialogueBoundary(editor, node) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
    const activeBlock = dialogueBlockAtSelection(editor);
    if (activeBlock) {
        if (!dialogueBlockText(activeBlock)) {
            const removed = removeDialogueBlock(activeBlock);
            if (removed) closeMentionMenu(node);
            return removed;
        }
        return false;
    }
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.startContainer)) return false;
    const scan = getDeletionScanStart(range, editor, "backward");
    if (!scan) return false;
    const found = findDialogueAcrossWhitespace(scan.start, editor, "backward");
    if (!found?.block) return false;
    for (const skipped of found.skipped) skipped.remove?.();
    const block = found.block;
    if (dialogueBlockText(block)) {
        if (!deleteLastDialogueContent(block)) return false;
        closeMentionMenu(node);
        return true;
    }
    const removed = removeDialogueBlock(block);
    if (removed) closeMentionMenu(node);
    return removed;
}

function positionMentionMenu(element, editor) {
    const selection = window.getSelection?.();
    const caret = selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : null;
    const editorRect = editor.getBoundingClientRect();
    const rect = caret && (caret.width || caret.height) ? caret : editorRect;
    const width = Math.min(280, Math.max(198, element.offsetWidth || 198));
    const height = Math.min(360, element.offsetHeight || 120);
    let left = rect.left;
    let top = rect.bottom + 6;
    if (left + width > window.innerWidth - 8) left = window.innerWidth - width - 8;
    if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
    element.style.left = `${Math.max(8, Math.round(left))}px`;
    element.style.top = `${Math.max(8, Math.round(top))}px`;
}

function chooseMention(node, option) {
    const state = node?.__h3MentionMenu;
    const range = state?.mention?.range;
    const editor = node?.__h3Editor;
    if (!range || !editor) return;
    range.deleteContents();
    const before = document.createTextNode("\u200B");
    const chip = makeMentionChip(option);
    const after = document.createTextNode("\u200B");
    const fragment = document.createDocumentFragment();
    fragment.append(before, chip, after);
    range.insertNode(fragment);
    const selection = window.getSelection?.();
    if (selection) {
        const caret = document.createRange();
        caret.setStart(after, after.textContent.length);
        caret.collapse(true);
        selection.removeAllRanges();
        selection.addRange(caret);
    }
    closeMentionMenu(node);
    syncPromptFromEditor(node);
    pushPromptHistory(node);
    editor.focus();
}

function renderMentionMenu(node) {
    const state = node?.__h3MentionMenu;
    if (!state) return;
    const { element, options, activeIndex } = state;
    element.textContent = "";
    const title = document.createElement("div");
    title.className = "h3-mention-menu-title";
    title.textContent = TEXT.mentionTitle;
    element.append(title);
    if (!options.length) {
        const empty = document.createElement("div");
        empty.className = "h3-mention-menu-empty";
        empty.textContent = TEXT.mentionEmpty;
        element.append(empty);
        return;
    }
    options.forEach((option, index) => {
        const item = document.createElement("div");
        item.className = `h3-mention-menu-item${index === activeIndex ? " is-active" : ""}`;
        const main = document.createElement("div");
        main.className = "h3-mention-menu-main";
        main.textContent = option.label;
        main.title = option.fullLabel || option.label || "";
        const detail = document.createElement("div");
        detail.className = "h3-mention-menu-detail";
        detail.textContent = option.source;
        const text = document.createElement("div");
        text.append(main, detail);
        item.append(makeMentionThumb(option, true), text);
        item.addEventListener("pointermove", () => {
            if (!node.__h3MentionMenu || node.__h3MentionMenu.activeIndex === index) return;
            node.__h3MentionMenu.activeIndex = index;
            renderMentionMenu(node);
        });
        item.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            event.stopPropagation();
            chooseMention(node, option);
        });
        element.append(item);
    });
}

function openMentionMenu(node, editor) {
    if (!canUseMediaMentions(node)) {
        closeMentionMenu(node);
        return false;
    }
    const mention = getMentionRange(editor);
    if (!mention) {
        closeMentionMenu(node);
        return false;
    }
    const query = mention.query.toLowerCase();
    const options = mentionOptions(node).filter((option) => !query || `${option.label} ${option.fullLabel || ""} ${option.source}`.toLowerCase().includes(query));
    const existing = node.__h3MentionMenu;
    if (existing) {
        existing.mention = mention;
        existing.options = options;
        existing.activeIndex = Math.min(existing.activeIndex, Math.max(0, options.length - 1));
        renderMentionMenu(node);
        positionMentionMenu(existing.element, editor);
        return true;
    }
    const element = document.createElement("div");
    element.className = "h3-mention-menu";
    applyNativeEditorTheme(element);
    document.body.append(element);
    node.__h3MentionMenu = { element, mention, options, activeIndex: 0 };
    renderMentionMenu(node);
    positionMentionMenu(element, editor);
    return true;
}

function syncMentionMenuToCaret(node, editor) {
    if (!canUseMediaMentions(node) || !getMentionRange(editor)) {
        closeMentionMenu(node);
        return false;
    }
    return openMentionMenu(node, editor);
}

function setWidgetOption(widget, key, value) {
    if (!widget) return;
    widget.options ||= {};
    if (value === undefined) delete widget.options[key];
    else widget.options[key] = value;
    if (widget._state?.options) {
        if (value === undefined) delete widget._state.options[key];
        else widget._state.options[key] = value;
    }
}

function isVueNodesMode() {
    return Boolean(globalThis.LiteGraph?.vueNodesMode);
}

function applyNativeEditorTheme(element) {
    if (!element?.style) return;
    const LiteGraph = globalThis.LiteGraph || {};
    const modern = isVueNodesMode();
    const widgetBg = LiteGraph.WIDGET_BGCOLOR || "#222";
    const widgetText = LiteGraph.WIDGET_TEXT_COLOR || "#ddd";
    const outline = LiteGraph.WIDGET_OUTLINE_COLOR || "rgba(255, 255, 255, 0.18)";
    const menuBg = LiteGraph.NODE_DEFAULT_BGCOLOR || "#1f1f1f";
    const signature = `${modern ? 1 : 0}|${widgetBg}|${widgetText}|${outline}|${menuBg}`;
    if (element.__h3NativeThemeSignature === signature) return;
    element.__h3NativeThemeSignature = signature;
    element.classList?.toggle("h3-native-vue-nodes", modern);
    element.classList?.toggle("h3-native-legacy-nodes", !modern);
    if (modern) {
        element.style.setProperty("--h3-native-widget-bg", "var(--component-node-widget-background, var(--secondary-background, #222))");
        element.style.setProperty("--h3-native-widget-text", "var(--component-node-foreground, var(--base-foreground, #ddd))");
        element.style.setProperty("--h3-native-widget-outline", "var(--component-node-widget-background-highlighted, var(--border-default, rgba(255, 255, 255, 0.18)))");
        element.style.setProperty("--h3-native-widget-focus", "var(--component-node-widget-background-highlighted, var(--border-default, rgba(255, 255, 255, 0.28)))");
        element.style.setProperty("--h3-native-widget-muted", "var(--component-node-foreground-secondary, var(--muted-foreground, rgba(255, 255, 255, 0.42)))");
        element.style.setProperty("--h3-native-menu-bg", "var(--component-node-widget-background, var(--comfy-menu-bg, #1f1f1f))");
        element.style.setProperty("--h3-native-widget-radius", "var(--radius-lg, 8px)");
        element.style.setProperty("--h3-native-widget-padding", "8px 12px");
        element.style.setProperty("--h3-native-widget-line-height", "var(--text-xs--line-height, 1.3333333)");
        element.style.setProperty("--h3-native-widget-text-size", "var(--text-xs, var(--comfy-textarea-font-size, 12px))");
        return;
    }
    element.style.setProperty("--h3-native-widget-bg", `var(--comfy-input-bg, ${widgetBg})`);
    element.style.setProperty("--h3-native-widget-text", `var(--input-text, ${widgetText})`);
    element.style.setProperty("--h3-native-widget-outline", `var(--border-color, ${outline})`);
    element.style.setProperty("--h3-native-widget-focus", `var(--border-color, ${outline})`);
    element.style.setProperty("--h3-native-widget-muted", "rgba(255, 255, 255, 0.42)");
    element.style.setProperty("--h3-native-menu-bg", `var(--comfy-menu-bg, ${menuBg})`);
    element.style.setProperty("--h3-native-widget-radius", "0px");
    element.style.setProperty("--h3-native-widget-padding", "2px");
    element.style.setProperty("--h3-native-widget-line-height", "normal");
    element.style.setProperty("--h3-native-widget-text-size", "var(--comfy-textarea-font-size, 12px)");
}

function syncEditorThemes(force = false) {
    const modern = isVueNodesMode();
    if (!force && lastVueNodesMode === modern) return;
    lastVueNodesMode = modern;
    for (const node of app.graph?._nodes || []) {
        if (!isTarget(node)) continue;
        applyNativeEditorTheme(node.__h3EditorWrap);
        applyNativeEditorTheme(node.__h3MentionMenu?.element);
    }
    app.graph?.setDirtyCanvas?.(true, true);
}

function installNativeThemeWatcher() {
    if (nativeThemeWatcherInstalled) return;
    nativeThemeWatcherInstalled = true;
    lastVueNodesMode = null;
    setInterval(() => syncEditorThemes(), 1000);
    for (const delay of [0, 60, 180]) setTimeout(() => syncEditorThemes(true), delay);
}

function patchEditorKeyHandling() {
    const proto = globalThis.LGraphCanvas?.prototype;
    if (!proto || proto.__h3PromptKeyHandlingPatched || typeof proto.processKey !== "function") return;
    proto.__h3PromptKeyHandlingPatched = true;
    const original = proto.processKey;
    proto.processKey = function processKeyWithH3PromptEditor(event) {
        const editor = event?.target?.closest?.(".h3-prompt-editor")
            || document.activeElement?.closest?.(".h3-prompt-editor")
            || activePromptNode?.__h3Editor;
        if (editor) {
            const node = editorPromptNode(editor);
            if (node && isPromptUndoRedoEvent(event)) handlePromptHistoryKeydown(node, event);
            return;
        }
        return original.apply(this, arguments);
    };
}

function hideOriginalPromptWidget(widget) {
    if (!widget) return;
    if (!widget.__h3PromptHidden) {
        widget.__h3PromptHidden = true;
        widget.__h3OriginalType = widget.type;
        widget.__h3OriginalComputeSize = widget.computeSize;
        widget.__h3OriginalHidden = widget.hidden;
        widget.__h3OriginalOptionsHidden = widget.options?.hidden;
        widget.__h3OriginalOptionsCanvasOnly = widget.options?.canvasOnly;
    }
    widget.hidden = true;
    setWidgetOption(widget, "hidden", true);
    setWidgetOption(widget, "canvasOnly", true);
    widget.type = "hidden";
    widget.computeSize = () => [0, -4];
}

function restoreOriginalPromptWidget(widget) {
    if (!widget?.__h3PromptHidden) return;
    widget.type = widget.__h3OriginalType || "customtext";
    widget.computeSize = widget.__h3OriginalComputeSize || (() => [220, 120]);
    widget.hidden = widget.__h3OriginalHidden ?? false;
    setWidgetOption(widget, "hidden", widget.__h3OriginalOptionsHidden);
    setWidgetOption(widget, "canvasOnly", widget.__h3OriginalOptionsCanvasOnly);
    widget.__h3PromptHidden = false;
}

function hideDomEditorWidget(widget) {
    if (!widget) return;
    if (!widget.__h3EditorHidden) {
        widget.__h3EditorHidden = true;
        widget.__h3EditorType = widget.type;
        widget.__h3EditorComputeSize = widget.computeSize;
    }
    widget.hidden = true;
    setWidgetOption(widget, "hidden", true);
    widget.type = "hidden";
    widget.computeSize = () => [0, -4];
}

function showDomEditorWidget(widget) {
    if (!widget?.__h3EditorHidden) return;
    widget.type = widget.__h3EditorType || "h3_prompt_mentions";
    widget.computeSize = widget.__h3EditorComputeSize || (() => [220, 96]);
    widget.hidden = false;
    setWidgetOption(widget, "hidden", false);
    widget.__h3EditorHidden = false;
}

function refreshVueNodeWidgets(node) {
    if (!Array.isArray(node?.widgets)) return;
    const widgets = [...node.widgets];
    try {
        if (isVueNodesMode()) node.widgets = [];
        node.widgets = widgets;
    } catch { /* Some frontends expose widgets as a read-only field. */ }
}

function getConditionalWidgetHeight(node, widget) {
    if (!widget) return Number(globalThis.LiteGraph?.NODE_WIDGET_HEIGHT) || 20;
    const storedHeight = Number(widget.__h3ConditionalRowHeight);
    if (Number.isFinite(storedHeight) && storedHeight > 0) return storedHeight;
    const measure = widget.__h3ConditionalOrigComputeSize || widget.computeSize;
    try {
        const measured = measure?.call(widget, Math.max(80, Number(node?.size?.[0]) || 220));
        const height = Number(measured?.[1]);
        if (Number.isFinite(height) && height > 0) {
            widget.__h3ConditionalRowHeight = height;
            return height;
        }
    } catch { /* Use the standard row height when a widget cannot be measured. */ }
    const height = Number(widget.computedHeight) > 0
        ? Number(widget.computedHeight)
        : Number(globalThis.LiteGraph?.NODE_WIDGET_HEIGHT) || 20;
    widget.__h3ConditionalRowHeight = height;
    return height;
}

function adjustNodeHeight(node, delta) {
    if (!node?.size || !Number.isFinite(delta) || !delta) return;
    const width = Number(node.size[0]) || 0;
    const beforeHeight = Number(node.size[1]) || 0;
    const nextHeight = Math.max(0, beforeHeight + delta);
    const nextSize = [width, nextHeight];
    node.setSize?.(nextSize);
    if (node.size) {
        node.size[0] = width;
        node.size[1] = nextHeight;
    } else {
        node.size = nextSize;
    }
    node._widgetSlotsDirty = true;
    node.setDirtyCanvas?.(true, true);
    node.graph?.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
}

function setNodeSizeExact(node, size) {
    if (!node || !Array.isArray(size) || size.length < 2) return false;
    const width = Number(size[0]);
    const height = Number(size[1]);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return false;
    const nextSize = [width, height];
    node.setSize?.(nextSize);
    if (Array.isArray(node.size)) {
        node.size[0] = width;
        node.size[1] = height;
    } else {
        node.size = nextSize;
    }
    node._widgetSlotsDirty = true;
    node.setDirtyCanvas?.(true, true);
    node.graph?.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    return true;
}

function restorePromptEditorStableSize(node) {
    const stableSize = Array.isArray(node?.__h3EditorStableSize) ? [...node.__h3EditorStableSize] : null;
    if (!stableSize || stableSize.length < 2) return false;
    const restored = setNodeSizeExact(node, stableSize);
    if (restored) node.__h3EditorStableSize = null;
    return restored;
}

function hideConditionalWidget(widget) {
    if (!widget) return false;
    let compactSize = false;
    try {
        const measured = widget.computeSize?.();
        compactSize = Number(measured?.[0]) === 0 && Number(measured?.[1]) === -4;
    } catch { /* The widget may not expose a measurable size yet. */ }
    const wasVisible = widget.hidden !== true
        || widget.options?.hidden !== true
        || widget.type !== "hidden"
        || !compactSize;
    const originalType = widget.type;
    const originalComputeSize = widget.computeSize;
    const originalHidden = widget.hidden;
    if (widget.type !== "hidden") widget.__h3ConditionalOrigType = widget.type;
    if (!Object.prototype.hasOwnProperty.call(widget, "__h3ConditionalOrigComputeSize")) {
        widget.__h3ConditionalOrigComputeSize = originalComputeSize;
        widget.__h3ConditionalHadComputeSize = Object.prototype.hasOwnProperty.call(widget, "computeSize");
        widget.__h3ConditionalOrigHidden = originalHidden;
        widget.__h3ConditionalOrigOptionsHidden = widget.options?.hidden;
        widget.__h3ConditionalOrigOptionsCanvasOnly = widget.options?.canvasOnly;
        widget.__h3ConditionalOrigComputedHeight = widget.computedHeight;
        widget.__h3ConditionalHadComputedHeight = Object.prototype.hasOwnProperty.call(widget, "computedHeight");
    }
    widget.hidden = true;
    if (widget.inputEl) widget.inputEl.style.display = "none";
    if (widget.element) widget.element.style.display = "none";
    widget.type = "hidden";
    widget.computeSize = () => [0, -4];
    widget.computedHeight = 0;
    setWidgetOption(widget, "hidden", true);
    setWidgetOption(widget, "canvasOnly", true);
    if (widget._state) {
        widget._state.hidden = true;
        widget._state.type = "hidden";
        widget._state.computedHeight = 0;
    }
    return wasVisible;
}

function showConditionalWidget(widget, node = null) {
    if (!widget) return false;
    const wasHidden = widget.type === "hidden"
        || widget.hidden === true
        || widget.options?.hidden === true
        || widget._state?.type === "hidden"
        || widget._state?.hidden === true
        || widget._state?.options?.hidden === true;
    if (!wasHidden) return false;
    widget.hidden = widget.__h3ConditionalOrigHidden ?? false;
    if (widget.inputEl) widget.inputEl.style.display = "";
    if (widget.element) widget.element.style.display = "";
    if (widget.type === "hidden") widget.type = widget.__h3ConditionalOrigType || "combo";
    if (widget.__h3ConditionalHadComputeSize) widget.computeSize = widget.__h3ConditionalOrigComputeSize;
    else delete widget.computeSize;
    if (widget.__h3ConditionalHadComputedHeight) widget.computedHeight = widget.__h3ConditionalOrigComputedHeight;
    else delete widget.computedHeight;
    setWidgetOption(widget, "hidden", false);
    setWidgetOption(widget, "canvasOnly", false);
    if (widget._state) {
        widget._state.hidden = widget.hidden;
        widget._state.type = widget.type;
        if (widget.__h3ConditionalHadComputedHeight) widget._state.computedHeight = widget.computedHeight;
        else delete widget._state.computedHeight;
        widget._state.options ||= {};
        if (widget.options?.hidden === undefined) delete widget._state.options.hidden;
        else widget._state.options.hidden = widget.options.hidden;
        if (widget.options?.canvasOnly === undefined) delete widget._state.options.canvasOnly;
        else widget._state.options.canvasOnly = widget.options.canvasOnly;
    }
    localizeComboWidget(widget, node);
    return wasHidden;
}

function setConditionalWidgetVisible(node, widget, visible, { adjustHeight = true } = {}) {
    if (!widget) return false;
    node.__h3ConditionalVisibility ||= new Map();
    const key = String(widget.name || widget.label || node.widgets?.indexOf(widget) || "widget");
    const previousTarget = node.__h3ConditionalVisibility.get(key);
    const rowHeight = getConditionalWidgetHeight(node, widget);
    // A hidden ComfyUI widget still contributes -4 px through computeSize().
    // Showing a row therefore needs rowHeight + 4 px, not just rowHeight;
    // otherwise the flexible prompt editor is compressed a little for every
    // expanded setting row instead of the node extending downward.
    const layoutDelta = rowHeight + 4;
    const changed = visible ? showConditionalWidget(widget, node) : hideConditionalWidget(widget);
    node.__h3ConditionalVisibility.set(key, Boolean(visible));
    if (!changed) return false;
    // Change height only when the desired state actually changed. ComfyUI may
    // reconstruct widget visibility while switching workflow tabs; that is a
    // visual reset, not a user-requested row insertion/removal, and must not
    // grow the node again.
    if (adjustHeight && (previousTarget === undefined || previousTarget !== Boolean(visible))) {
        adjustNodeHeight(node, visible ? layoutDelta : -layoutDelta);
    }
    refreshVueNodeWidgets(node);
    restoreWidgetInputContracts(node);
    node._widgetSlotsDirty = true;
    return true;
}

// MiniMax H3 durations are quantized on a 24 FPS temporal grid, so an
// arbitrary "seconds" value is not what the backend actually renders. These
// helpers mirror nodes.py so the optimizer payloads and the stored widget
// values describe the real delivery length instead of the raw input.
const H3_FPS = 24;

function h3FrameLengthFrames(seconds, fps = H3_FPS) {
    // _frame_length: visible 17k+5 grid (native warm-up of 5 frames).
    const targetFrames = Math.max(5, Number(seconds) * Number(fps));
    return Math.max(0, Math.round((targetFrames - 5) / 17)) * 17 + 5;
}

function h3MotionContextFrameLengthFrames(seconds, fps = H3_FPS) {
    // _motion_context_output_frame_length for later segments: a plain 17k grid.
    const targetFrames = Math.max(1, Number(seconds) * Number(fps));
    return Math.max(17, Math.round(targetFrames / 17) * 17);
}

function h3SnappedSeconds(seconds, { position = 0, fps = H3_FPS } = {}) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value <= 0) return value;
    const frames = position > 0
        ? h3MotionContextFrameLengthFrames(value, fps)
        : h3FrameLengthFrames(value, fps);
    // Snap and convert with the SAME rate: frames / fps is a self-map, so
    // this stays idempotent for any fps. The stored seconds follow the
    // input-fps semantics (frame_count / fps), matching what the optimizer
    // should plan against.
    return Math.round((frames / fps) * 1000) / 1000;
}

function h3SnapSegmentSecondsSpec(spec, { fps = H3_FPS } = {}) {
    const parts = String(spec || "").replace(/\uff0c/g, ",")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    if (parts.length < 2) return null;
    const snapped = parts.map((item, index) => {
        const value = Number.parseFloat(item);
        if (!Number.isFinite(value) || value <= 0) return null;
        return String(h3SnappedSeconds(value, { position: index, fps }));
    });
    if (snapped.some((item) => item === null)) return null;
    const original = parts.join(",");
    const result = snapped.join(",");
    return result === original ? null : result;
}

function h3SecondsWidgetHint(seconds, position = 0, fps = H3_FPS) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value <= 0) return null;
    const frames = position > 0
        ? h3MotionContextFrameLengthFrames(value, fps)
        : h3FrameLengthFrames(value, fps);
    // Same-rate conversion as the snap itself, so the label's frame count and
    // seconds always agree with the stored value at the node's current fps.
    const actual = frames / fps;
    return `${frames}\u5e27 \u00b7 ${actual.toFixed(3)}s`;
}

function syncSecondsWidgetLabel(node) {
    const seconds = getWidget(node, "seconds");
    if (!seconds) return;
    const value = Number(seconds.value);
    if (!Number.isFinite(value) || value <= 0) return;
    // The seconds row is only an input on non-segment nodes; segment nodes
    // derive it from segment_seconds, which syncSegmentSummary labels.
    if (isSegmentMode(node)) return;
    const hint = h3SecondsWidgetHint(value, 0, nodeFpsValue(node));
    if (hint) seconds.label = `${TEXT.seconds}（${hint}）`;
}

function syncFpsWidgetLabel(node) {
    const fpsWidget = getWidget(node, "fps");
    if (!fpsWidget) return;
    const value = Number(fpsWidget.value);
    if (!Number.isFinite(value) || Math.abs(value - H3_FPS) < 0.01) {
        fpsWidget.label = TEXT.fps;
        return;
    }
    // The delivery muxer is hardcoded to 24 FPS upstream, so any other rate
    // only rescales the frame-grid math while the video still plays at 24.
    fpsWidget.label = `${TEXT.fps}（${ZH_BROWSER ? "建议值：24" : "recommended: 24"}）`;
}

function nodeFpsValue(node) {
    // Context Segments locks fps to 24 upstream; the Easy node reads the
    // widget. Any non-finite value falls back to the H3-native 24.
    const value = Number(getWidgetValue(node, "fps", H3_FPS));
    return Number.isFinite(value) && value > 0 ? value : H3_FPS;
}

function snapSecondsWidgetsOnConfigure(node) {
    if (!isTarget(node)) return;
    const fps = nodeFpsValue(node);
    const seconds = getWidget(node, "seconds");
    if (seconds && !isSegmentMode(node)) {
        const snapped = h3SnappedSeconds(seconds.value, { fps });
        if (Number.isFinite(snapped) && snapped !== Number(seconds.value)) {
            seconds.value = snapped;
            if (seconds._state) seconds._state.value = snapped;
        }
        syncSecondsWidgetLabel(node);
    }
    if (isSegmentMode(node)) {
        const segmentSeconds = getWidget(node, "segment_seconds");
        if (segmentSeconds) {
            const snapped = h3SnapSegmentSecondsSpec(String(segmentSeconds.value || ""), { fps });
            if (snapped != null) {
                segmentSeconds.value = snapped;
                if (segmentSeconds._state) segmentSeconds._state.value = snapped;
            }
        }
        syncSegmentSummary(node);
    }
    syncFpsWidgetLabel(node);
}

function syncSegmentSummary(node) {
    if (!isSegmentMode(node)) return false;
    const localSecondsSpec = String(getWidgetValue(node, "segment_seconds", "") || "");
    const linkedSeconds = linkedInputValue(node, "segment_seconds");
    const secondsSpec = String(linkedSeconds.found ? linkedSeconds.value ?? "" : localSecondsSpec);
    const seconds = getWidget(node, "seconds");
    const segmentSeconds = getWidget(node, "segment_seconds");
    const segmentSecondsInput = node?.inputs?.find((input) => String(input?.name || "") === "segment_seconds");
    const totalSecondsInput = node?.inputs?.find((input) => String(input?.name || "") === "seconds");
    // An external segment-duration source is authoritative when its current
    // widget value is readable. If a source does not expose a frontend value
    // (for example a pass-through Set/Get node), keep the existing summary
    // instead of replacing it with the stale local fallback.
    const canSyncFromLinkedSpec = segmentSecondsInput?.link == null || linkedSeconds.found;
    // Snap per-segment durations onto the real 17k(+5) frame grid first, then
    // derive the summary total from the snapped spec so it matches what the
    // backend will actually render.
    let effectiveSpec = secondsSpec;
    if (segmentSeconds && segmentSecondsInput?.link == null && !node.__h3SegmentSecondsSnapping) {
        const snapped = h3SnapSegmentSecondsSpec(localSecondsSpec, { fps: nodeFpsValue(node) });
        if (snapped != null) {
            node.__h3SegmentSecondsSnapping = true;
            try {
                segmentSeconds.value = snapped;
                if (segmentSeconds._state) segmentSeconds._state.value = snapped;
                effectiveSpec = snapped;
            } finally {
                node.__h3SegmentSecondsSnapping = false;
            }
        }
    }
    const effectiveParts = effectiveSpec.split(",").map((item) => item.trim()).filter(Boolean);
    const total = effectiveParts.reduce((sum, item) => {
        const value = Number.parseFloat(item);
        return Number.isFinite(value) ? sum + value : sum;
    }, 0);
    if (seconds && total > 0 && canSyncFromLinkedSpec && totalSecondsInput?.link == null) {
        seconds.value = Math.round(total * 1000) / 1000;
        if (seconds._state) seconds._state.value = seconds.value;
    }
    if (segmentSeconds) {
        const hintParts = effectiveSpec.split(",").map((item) => Number.parseFloat(item.trim())).filter((item) => Number.isFinite(item));
        const hints = hintParts.map((value, index) => h3SecondsWidgetHint(value, index, nodeFpsValue(node))).filter(Boolean);
        if (hints.length) {
            segmentSeconds.label = `${TEXT.segmentSeconds}（${hints.join(" | ")}）`;
        } else {
            segmentSeconds.label = TEXT.segmentSeconds;
        }
    }
    return true;
}

function promptTextForDoc(node, doc) {
    if (Array.isArray(doc?.parts)) {
        const loaderOptions = mediaLoaderReferenceOptions(node);
        if (loaderOptions) {
            return doc.parts.map((part) => {
                if (part?.type !== "mention") return promptTextFromPart(part);
                const option = findMentionOption(loaderOptions, part, referenceMentionMode(node));
                return option?.tag || "";
            }).join("");
        }
        return promptDocTextFromParts(doc.parts);
    }
    return String(getWidget(node, "prompt")?.value || "");
}

function promptTextForSlot(node, slot) {
    return promptTextForDoc(node, slot ? getSlotDoc(slot, promptSourceMode(node)) : null);
}

function promptTextForOptimizer(node) {
    return promptTextForDoc(node, activePromptDoc(node));
}

function contextFrameGrid(node) {
    const mode = canonicalOption("continuity_mode", getWidgetValue(node, "continuity_mode", CONTINUITY_LATENT));
    return AV_CONTINUITY_MODES.has(mode) ? AV_CONTEXT_FRAME_GRID : GUIDE_CONTEXT_FRAME_GRID;
}

function syncContextLengthWidget(node) {
    const widget = getWidget(node, "context_length");
    if (!widget || (!isSegmentMode(node) && !isSelectedVideoContextSegmented(node))) return false;
    const grid = contextFrameGrid(node);
    widget.options ||= {};
    widget.options.min = grid[0];
    widget.options.max = grid[grid.length - 1];
    widget.options.step = grid.length > 1 ? grid[1] - grid[0] : 1;
    const current = Number(widget.value);
    const value = Number.isFinite(current)
        ? grid.reduce((best, candidate) => Math.abs(candidate - current) < Math.abs(best - current) ? candidate : best, grid[0])
        : grid[0];
    const changed = current !== value;
    if (changed) {
        widget.value = value;
        if (widget._state) widget._state.value = value;
    }
    return changed;
}

function syncModeWidgets(node, { adjustHeight = true } = {}) {
    const advanced = isAdvancedEnabled(node);
    const contextOptimizerMode = canonicalOption(
        "context_prompt_optimizer_mode",
        getWidgetValue(node, "context_prompt_optimizer_mode", "whole_sequence"),
    );
    const contextNode = isContextSegmentsNode(node);
    const selectedVideoContext = isSelectedVideoContextNode(node);
    const selectedSegmentMode = canonicalOption(
        "selected_video_segment_mode",
        getWidgetValue(node, "segment_mode", SELECTED_VIDEO_SEGMENT_WHOLE),
    );
    const selectedVideoSegmented = selectedVideoContext && selectedSegmentMode !== SELECTED_VIDEO_SEGMENT_WHOLE;
    const segmentContextNode = contextNode || selectedVideoSegmented;
    const changed = [
        syncContextLengthWidget(node),
        setConditionalWidgetVisible(node, getWidget(node, "mode"), !contextNode, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "audio_mode"), contextNode, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "fps"), advanced && !segmentContextNode, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "keyframe_role"), advanced && !isReferenceMode(node) && !segmentContextNode, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "ref_image_size"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "reference_mention_mode"), advanced && (isImageNode(node) || isReferenceMode(node)), { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "aspect_ratio"), !isCustomResolution(node), { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "width"), isCustomResolution(node), { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "height"), isCustomResolution(node), { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "prompt_optimizer_settings"), advanced, { adjustHeight }),
        // Prompt guide is now a global optimizer setting. Keep the node field
        // hidden as a compatibility slot for older workflow data.
        setConditionalWidgetVisible(node, getWidget(node, "prompt_optimizer_scene_guide"), false, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "context_prompt_optimizer_mode"), segmentContextNode && advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "context_prompt_optimizer_concurrency"), segmentContextNode && advanced && contextOptimizerMode === "per_segment", { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "segment_seconds"), isSegmentMode(node), { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "context_length"), segmentContextNode, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "continuity_mode"), segmentContextNode, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "segment_mode"), selectedVideoContext, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "segment_cuts"), selectedVideoContext && selectedSegmentMode !== SELECTED_VIDEO_SEGMENT_WHOLE, { adjustHeight }),
    ].some(Boolean);
    if (!isSegmentMode(node)) {
        const segmentSeconds = getWidget(node, "segment_seconds");
        if (segmentSeconds) segmentSeconds.label = TEXT.segmentSeconds;
    } else {
        syncSegmentSummary(node);
    }
    const cuts = getWidget(node, "segment_cuts");
    if (cuts && selectedVideoContext) {
        cuts.label = selectedSegmentMode === SELECTED_VIDEO_SEGMENT_FRAME_CUTS
            ? TEXT.selectedVideoFrameCuts
            : TEXT.selectedVideoTimeCuts;
    }
    restoreWidgetInputContracts(node);
    if (changed) {
        refreshVueNodeWidgets(node);
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
    }
    return changed;
}

function syncSegmentRefineWidgets(node, { adjustHeight = true } = {}) {
    if (!isAnySegmentRefineNode(node)) return false;
    // Combo widgets expose their localized display label as .value. Convert
    // it back to the stable enum before deciding which parameter rows to show.
    const refineMode = canonicalOption("refine_mode", getWidgetValue(node, "refine_mode", "pixel_resize"));
    const refineExecution = canonicalOption("refine_execution", getWidgetValue(node, "refine_execution", "whole_segment"));
    const tiled = refineExecution === "tiled_low_vram";
    const latent = refineMode === "latent_upscale";
    // The 2D node adds a sizing selector; the 3D one is multiplier-only and has
    // no such widget, so the lookup simply yields nothing there.
    const sizing = canonicalOption(
        "latent_upscale_sizing",
        getWidgetValue(node, "latent_upscale_sizing", "scale by multiplier"),
    );
    const wantsScale = latent && sizing === "scale by multiplier";
    const wantsMegapixels = latent && sizing === "megapixels";
    // "Target dimensions" reuses the same pixel-space width/height rows as
    // pixel resize; both align identically inside the upscaler.
    const wantsTargetSize = refineMode === "pixel_resize" || (latent && sizing === "target dimensions");
    const changed = [
        setConditionalWidgetVisible(node, getWidget(node, "target_width"), wantsTargetSize, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "target_height"), wantsTargetSize, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_model"), latent, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_scale"), wantsScale, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_sizing"), latent, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_megapixels"), wantsMegapixels, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_sharpness"), latent, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_chunk_frames"), latent, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_device"), latent, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "latent_upscale_precision"), latent, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "tile_width"), tiled, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "tile_height"), tiled, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "tile_overlap"), tiled, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "tile_fade"), tiled, { adjustHeight }),
    ].some(Boolean);
    if (changed) {
        refreshVueNodeWidgets(node);
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
    }
    return changed;
}

function syncSelfLiftWidgets(node, { adjustHeight = true } = {}) {
    const advanced = asBoolean(getWidgetValue(node, "advanced", false));
    const changed = [
        setConditionalWidgetVisible(node, getWidget(node, "cfg"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "rho"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "w_min"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "w_max"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "upscaler_device"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "upscaler_precision"), advanced, { adjustHeight }),
        setConditionalWidgetVisible(node, getWidget(node, "upscaler_chunking"), advanced, { adjustHeight }),
    ].some(Boolean);
    if (changed) {
        refreshVueNodeWidgets(node);
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
    }
    return changed;
}

function repairNodeLayout(node) {
    if (!node) return;
    const run = () => {
        restoreWidgetInputContracts(node);
        refreshVueNodeWidgets(node);
        restoreWidgetInputContracts(node);
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 0);
}

function togglePromptSource(node, next) {
    if (!node?.__h3Editor) return;
    const source = next === PROMPT_SOURCE_OPTIMIZED ? PROMPT_SOURCE_OPTIMIZED : PROMPT_SOURCE_ORIGINAL;
    if (promptSourceMode(node) === source) return;
    // 切换前无条件落盘：是否真该写由 syncPromptFromEditor 内部判定（回退态且 DOM 未改动才跳过）。
    // 之前用 activePromptDocHasParts 当门禁，空容器里刚粘贴/插行但还没落盘的改动会被直接丢掉。
    syncPromptFromEditor(node, false);
    setPromptSourceMode(node, source);
    syncPromptWidgetFallback(node);
    renderEditorFromNode(node, true);
    syncEditorMode(node);
    resetPromptHistory(node);
    syncPromptSourceButton(node);
    syncSlotNameButton(node);
    const editor = node.__h3Editor;
    editor.focus({ preventScroll: true });
    setEditorCaretAtEnd(editor);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
}

function togglePromptSlot(node, nextId) {
    if (!node?.__h3Editor) return;
    const targetId = Number(nextId);
    if (!Number.isFinite(targetId) || targetId === Number(activeSlotId(node))) return;
    syncPromptFromEditor(node, false);
    setActiveSlotId(node, targetId);
    syncPromptWidgetFallback(node);
    renderEditorFromNode(node, true);
    syncEditorMode(node);
    resetPromptHistory(node);
    syncPromptSourceButton(node);
    syncSlotNameButton(node);
    const editor = node.__h3Editor;
    editor.focus({ preventScroll: true });
    setEditorCaretAtEnd(editor);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
}

function addPromptSlot(node) {
    const slots = promptSlots(node);
    if (!node?.__h3Editor || !slots || slots.length >= MAX_PROMPT_SLOTS) return;
    // 深拷贝前先落盘，保证新槽拿到的是编辑器里最新的内容。
    syncPromptFromEditor(node, false);
    const current = activeSlot(node);
    const maxId = slots.reduce((max, slot) => Math.max(max, Number(slot?.id) || 0), 0);
    const slot = {
        id: maxId + 1,
        name: "",
        original: current?.original ? clonePromptDoc(current.original) : null,
        optimized: current?.optimized ? clonePromptDoc(current.optimized) : null,
    };
    slots.push(slot);
    setActiveSlotId(node, slot.id);
    syncPromptWidgetFallback(node);
    renderEditorFromNode(node, true);
    syncEditorMode(node);
    resetPromptHistory(node);
    syncPromptSourceButton(node);
    syncSlotNameButton(node);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
}

function removePromptSlot(node, slotId) {
    const slots = promptSlots(node);
    if (!slots || slots.length <= 1) return;
    const index = slots.findIndex((slot) => Number(slot?.id) === Number(slotId));
    if (index < 0) return;
    // 不再弹 confirm：入口只有浮窗右上角那颗按钮，且本身是"点两下才删"（第一下变红待确认），
    // 已经挡住了误删，没必要再弹一个系统对话框打断操作。
    // 必须先判定"删的是不是激活槽"再 splice：splice 后被删 id 已不存在，
    // activeSlotId 会兜底成槽 1，导致激活判断失效（指针漂移 → 槽 1 被覆盖的根因）。
    const isActive = Number(activeSlotId(node)) === Number(slotId);
    slots.splice(index, 1);
    if (isActive) {
        const next = slots[Math.max(0, index - 1)] || slots[0];
        setActiveSlotId(node, Number(next.id));
        syncPromptWidgetFallback(node);
        renderEditorFromNode(node, true);
        syncEditorMode(node);
        resetPromptHistory(node);
    }
    syncPromptSourceButton(node);
    syncSlotNameButton(node);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
}

function slotDisplayName(node, slot) {
    const slots = promptSlots(node) || [];
    const index = slots.findIndex((item) => item === slot);
    const name = String(slot?.name || "").trim();
    if (name) return name;
    return `${TEXT.slotDefaultName}${index >= 0 ? index + 1 : 1}`;
}

// 把某个槽位挪到 dropIndex 指的缝上（dropIndex 是"重排前"的下标，0..n，n = 插到末尾）。
// 只动顺序、不动激活槽：激活槽是按 id 找的，所以编辑器内容不用重载，也绝不会串槽。
function movePromptSlot(node, slotId, dropIndex) {
    const slots = promptSlots(node);
    if (!slots || slots.length < 2) return;
    const from = slots.findIndex((slot) => Number(slot?.id) === Number(slotId));
    if (from < 0) return;
    // 插回自己前面 / 自己后面那条缝 = 原地不动。
    if (dropIndex === from || dropIndex === from + 1) return;
    const target = dropIndex > from ? dropIndex - 1 : dropIndex;
    if (target < 0 || target >= slots.length || target === from) return;
    const [moved] = slots.splice(from, 1);
    slots.splice(target, 0, moved);
    // 默认槽名（槽 1/2/3…）是按下标取的，顺序一变整条工具条都得重画。
    syncPromptSourceButton(node);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    // 顺序属于工作流状态，必须让图谱记一笔，否则存盘/撤销都拿不到新顺序。
    app.graph?.change?.();
}

// 槽位 hover 浮窗，替代原生 title 提示（原生 tooltip 延迟长、样式不可控，深色主题下很突兀）。
// 浮窗嵌在 .h3-prompt-editor-tools 里做绝对定位，和删除角标同一层级：脚本 DOM 跟着节点
// 一起被画布缩放，字号观感才和按钮一致。挂在槽位组内会被它的 overflow 裁掉。
const promptSlotTipState = { element: null, anchor: null, rootElement: null, hideTimer: 0, watching: false };
// 浮窗与锚点之间的缝：箭头正好填满这段距离，指针从按钮能一路滑进浮窗，不会踩空掉下去。
const PROMPT_SLOT_TIP_GAP = 5;
// 名字区（输入框）的宽度范围；浮窗总宽 = 名字区 + 序号格 + 删除钮 + 内边距边框 + 两段缝。
const PROMPT_SLOT_TIP_MIN_WIDTH = 40;
const PROMPT_SLOT_TIP_MAX_WIDTH = 150;
const PROMPT_SLOT_TIP_ARROW_INSET = 10;
// 序号格与删除钮都是 15px，左右对称，中间的名字才是相对整块浮窗真正居中。
const PROMPT_SLOT_TIP_SIDE_SIZE = 15;
// 边框左右 2 + 内边距左右 14 = 16；row 里两段 4px 缝 = 8。
const PROMPT_SLOT_TIP_CHROME_WIDTH = 16;
const PROMPT_SLOT_TIP_ROW_GAP = 4;
// 指针离开「按钮 ∪ 浮窗」之后才隐藏；这个值只决定"离开后多久收"，不再承担"能不能移进去"。
const PROMPT_SLOT_TIP_HIDE_DELAY = 200;
// 删除按钮点了第一下之后的待确认时长，超时自动还原。
const PROMPT_SLOT_TIP_CONFIRM_DELAY = 2600;

// 槽位拖拽排序（2026-12-13）：按住数字段横向拖动，光标指出会插进哪条缝，松手即落位。
// 状态放模块级——同一时刻只可能有一个指针在拖，挂在节点上反而要额外处理"拖到一半节点被删"。
const promptSlotDragState = {
    pending: false,      // 按下了，但位移还没过阈值（此刻仍算普通点击）
    active: false,       // 已越过阈值，真的在拖
    justDragged: false,  // 刚拖完：紧随其后的那次 click 必须吞掉，否则会误切到指针底下的槽
    node: null,
    button: null,
    group: null,
    pointerId: 0,
    slotId: 0,
    fromIndex: -1,
    dropIndex: -1,
    startX: 0,
    lastX: 0,
    lastY: 0,
    raf: 0,
    clearTimer: 0,
};
// 横向位移超过这个像素数才升级成拖动，否则保持"点一下切槽"的原手感（槽位格只有 17px 宽）。
const SLOT_DRAG_THRESHOLD = 4;
// 拖到槽位条左右边缘这么近时自动横向滚动：20 槽溢出时不然拖不到看不见的那几格。
const SLOT_DRAG_EDGE_BAND = 14;
const SLOT_DRAG_EDGE_STEP = 9;
// 松手后多久之内把那记 click 当成拖动的尾巴吞掉（按钮已被重建，click 可能落到新按钮上）。
const SLOT_DRAG_CLICK_GUARD_MS = 400;
// 松手落位后的移位过渡时长：重排是整条重画、新按钮一帧到位，不补这段就"看不见换位"。
const SLOT_REFLOW_MS = 240;
// 序号翻动的时长。被拖那格的数值步进仍等位移走完再开始（先滑到位、再一个个跳），
// 被它推开的格子则是"边被推开边翻号"（2026-12-13 用户要求：数字变化的时机抬到和推开动画同时）。
const SLOT_ROLL_MS = 190;
// 数值步进：总时长 = 步数 × 单步时长，不封顶也不均摊，每步停留恒定。
// 10 步以内每步 60ms（≈3~4 帧，刚好越过"一帧跳两个数"的闪烁线）；
// 超过 10 步降到每步 50ms，免得 19 步要跨 1.1 秒太久（19 步 = 950ms）。
const SLOT_ROLL_STEP_MS = 60;
const SLOT_ROLL_FAST_STEP_MS = 50;
const SLOT_ROLL_FAST_FROM = 10;
// finish：半路被打断时把格子收回终点号（数值步进专用），免得那一格停在"中间值"上。
const promptSlotRollState = { timer: 0, raf: 0, finish: null };
// ─── [实验] 拖动时让槽名浮窗挂在插入光标上（2026-12-13，试完再决定去留）────────
// 关掉只需把这里改成 false；整段（本组常量 + promptSlotDragTip* 三个函数 + CSS 的
// .h3-prompt-slot-tip.is-following 两条规则）可整体删除，拖拽排序本身不受影响。
const SLOT_DRAG_TIP_FOLLOW = true;
// 浮窗底边与插入光标的垂直间距（4px 箭头 + 一条缝），按画布缩放后使用。
const SLOT_DRAG_TIP_GAP = 6;
// 浮窗**不跟指针走**，而是挂在插入光标（那条 2px 青绿竖线）上：指针在整条槽位条上怎么晃，
// 只要插入点没换缝，浮窗就一动不动 —— 等于把它做成了光标自身的一部分。
// lockedTop：y 轴在拿起来时定一次（贴在槽位条上方那句高度），之后完全不动。
// scale：画布缩放系数，见 promptSlotDragTipScale。
const promptSlotDragTipState = { element: null, lockedTop: null, scale: 1 };
// ─── [实验] 结束 ──────────────────────────────────────────────────────────

// 浮窗宽度跟着标题长度走（不塞测量节点，用 canvas 实测：和输入框同一套字体，量出来就是排版宽度）。
// 早先是纯按字符估（全角 11px / 半角 6.6px）：中文刚好一分不差，但纯英文数字会被低估 ——
// 数字与大写在 Segoe UI Semibold 下都超过 0.6 字宽（W≈11.8、AE2026≈41.7 而估 39.6），
// 名字区按估算值一卡，末尾就冒出省略号（用户实报：只有英文和数字的名字会差一点）。
// 所以优先实测，量不到（测试桩 / 无 canvas 的环境）才退回估算。
function promptSlotTipTextWidth(text) {
    const value = String(text || "");
    if (!value) return 0;
    let context = promptSlotTipTextWidth.canvas;
    if (context === undefined) {
        context = null;
        try {
            const probe = typeof document !== "undefined"
                ? document.createElement?.("canvas")?.getContext?.("2d")
                : null;
            if (probe) {
                // 与 .h3-prompt-slot-tip-input 的 font 一字不差，否则量出来的不是排版宽度。
                probe.font = '600 11px system-ui, "Segoe UI", sans-serif';
                probe.letterSpacing = "0px"; // 输入框是 letter-spacing: 0；不写会带上字体默认字距
                // 字体串被拒绝时 ctx.font 仍是默认的 10px sans-serif，量出来会偏小 —— 宁可不量。
                if (String(probe.font).includes("11px")) context = probe;
            }
        } catch (error) {
            context = null;
        }
        promptSlotTipTextWidth.canvas = context; // 量不了就记成 null，别每次悬停再失败一遍
    }
    if (context) {
        try {
            const measured = context.measureText(value).width;
            if (Number.isFinite(measured) && measured > 0) return measured;
        } catch (error) {
            // 落到下面的估算
        }
    }
    let width = 0;
    for (const char of value) {
        width += (char.codePointAt(0) || 0) > 0x2e7f ? 11 : 6.9;
    }
    return width;
}

function promptSlotTipInputWidth(text) {
    // 8 = 输入框左右内边距 6 + 边框 2；再留 2px 余量吃掉亚像素取整 ——
    // 文字宽度和可用宽度刚好相等时，半个像素的差也会把末尾变成省略号。
    const raw = Math.ceil(promptSlotTipTextWidth(text)) + 8 + 2;
    return Math.round(Math.min(PROMPT_SLOT_TIP_MAX_WIDTH, Math.max(PROMPT_SLOT_TIP_MIN_WIDTH, raw)));
}

// 浮窗总宽：序号格 + 名字区 + 删除钮 + 两段缝 + 内边距边框。名字越长整体越宽，不是固定值。
function promptSlotTipWidth(text, options) {
    const removable = Boolean(options?.removable);
    const sides = PROMPT_SLOT_TIP_SIDE_SIZE + (removable ? PROMPT_SLOT_TIP_SIDE_SIZE : 0);
    const gaps = PROMPT_SLOT_TIP_ROW_GAP * (removable ? 2 : 1);
    return Math.round(PROMPT_SLOT_TIP_CHROME_WIDTH + sides + gaps + promptSlotTipInputWidth(text));
}

function promptSlotTipHost(anchor) {
    return anchor?.closest?.(".h3-prompt-editor-tools") || null;
}

// 只负责取/建元素，不改 state.element —— 改在这里会让 showPromptSlotTip 认不出"上一个浮窗"。
function promptSlotTipElement(host) {
    const decorate = (tip) => {
        // 可交互浮窗（改名输入框）需要指针能进得去；两者之间隔着箭头那几像素，所以要"延迟隐藏"。
        tip.addEventListener("pointerenter", clearPromptSlotTipTimer);
        tip.addEventListener("pointerleave", scheduleHidePromptSlotTip);
        // 点浮窗任意位置都落到输入框上，不用非要点中那一行小字。
        tip.addEventListener("pointerdown", (event) => {
            if (!tip.classList.contains("is-interactive")) return;
            const input = tip.querySelector?.("input");
            if (!input) return;
            // 按在浮窗留白上也不能让输入框失焦 —— 失焦就等于提交并关窗了。
            event.preventDefault();
            if (document.activeElement === input) return;
            input.focus();
            input.select?.();
        });
        return tip;
    };
    if (host) {
        if (host.__h3PromptSlotTip?.isConnected) return host.__h3PromptSlotTip;
        const tip = document.createElement("div");
        tip.className = "h3-prompt-slot-tip";
        tip.setAttribute("role", "tooltip");
        host.append(tip);
        host.__h3PromptSlotTip = tip;
        return decorate(tip);
    }
    if (promptSlotTipState.rootElement?.isConnected) return promptSlotTipState.rootElement;
    const tip = document.createElement("div");
    tip.className = "h3-prompt-slot-tip is-fixed";
    tip.setAttribute("role", "tooltip");
    document.body.append(tip);
    promptSlotTipState.rootElement = tip;
    return decorate(tip);
}

function clearPromptSlotTipTimer() {
    if (!promptSlotTipState.hideTimer) return;
    globalThis.clearTimeout(promptSlotTipState.hideTimer);
    promptSlotTipState.hideTimer = 0;
}

// 浮窗里正在输入时不许关，否则指针一离开浮窗改名就断了。
function promptSlotTipIsEditing() {
    const tip = promptSlotTipState.element;
    const active = document.activeElement;
    return Boolean(tip && active && tip.contains(active));
}

function hidePromptSlotTip() {
    clearPromptSlotTipTimer();
    if (promptSlotTipIsEditing()) return;
    const tip = promptSlotTipState.element;
    if (tip) resetPromptSlotTipRemove(tip);
    promptSlotTipState.anchor = null;
    stopPromptSlotTipHoverWatch();
    tip?.classList.remove("is-visible");
}

// 【关键】悬停区 = 按钮 ∪ 浮窗。指针只要还在这两块矩形里（含箭头那一小段缝），浮窗就不许消失。
// 不再靠"离开按钮后压一个计时器，赌指针能赶在到点前进浮窗"——那套在画布缩放下必输。
function promptSlotTipHoverInside(x, y) {
    const targets = [promptSlotTipState.anchor, promptSlotTipState.element];
    return targets.some((el) => {
        const rect = el?.getBoundingClientRect?.();
        if (!rect) return false;
        return x >= rect.left - 3 && x <= rect.right + 3 && y >= rect.top - 3 && y <= rect.bottom + 3;
    });
}

function onPromptSlotTipPointerMove(event) {
    if (!promptSlotTipState.element?.classList.contains("is-visible")) return;
    if (promptSlotTipHoverInside(event.clientX, event.clientY)) {
        clearPromptSlotTipTimer();
        return;
    }
    // 已经不在悬停区里了：只启一次倒计时，别让"一直在画布上划"把浮窗留在屏幕上。
    if (!promptSlotTipState.hideTimer) scheduleHidePromptSlotTip();
}

function startPromptSlotTipHoverWatch() {
    if (promptSlotTipState.watching) return;
    promptSlotTipState.watching = true;
    globalThis.document?.addEventListener?.("pointermove", onPromptSlotTipPointerMove, true);
}

function stopPromptSlotTipHoverWatch() {
    if (!promptSlotTipState.watching) return;
    promptSlotTipState.watching = false;
    globalThis.document?.removeEventListener?.("pointermove", onPromptSlotTipPointerMove, true);
}

// 只有指针真的离开那两块矩形之后，这个计时器才会跑完。
function scheduleHidePromptSlotTip() {
    clearPromptSlotTipTimer();
    promptSlotTipState.hideTimer = globalThis.setTimeout(() => {
        promptSlotTipState.hideTimer = 0;
        hidePromptSlotTip();
    }, PROMPT_SLOT_TIP_HIDE_DELAY);
}

// 删除钮的常态 × 用 SVG 画：字符 "×" 的行高与基线让它视觉上偏右下，怎么调 line-height 都对不准中心。
// viewBox 12×12、两条线 3→9 完全对称，flex 居中后就是几何正中。
// 上膛后不再换图标，改成盖上一层"删除"文字标签（见 promptSlotTipRemoveLabel）。
function promptSlotTipRemoveIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 12 12");
    svg.setAttribute("width", "9");
    svg.setAttribute("height", "9");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.classList.add("h3-prompt-slot-tip-remove-icon", "is-cross");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M3 3 9 9M9 3 3 9");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.5");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.append(path);
    return svg;
}

// 上膛态的文字标签：绝对定位挂在 15px 圆钮上，往左铺开、盖在名字框上方。
// 关键是它不参与 row 的排版 —— 浮窗宽度是按「15px 删除格」算死的，
// 按钮一变宽就会把整窗撑开，所以只能浮起来、不能占位。
function promptSlotTipRemoveLabel() {
    const label = document.createElement("span");
    label.className = "h3-prompt-slot-tip-remove-label";
    label.textContent = TEXT.slotRemoveLabel;
    label.setAttribute("aria-hidden", "true");
    return label;
}

// 按钮内容（× + 文字标签）常驻，两个状态都由 CSS 切换；只有被外部清空时才补回来。
function ensurePromptSlotTipRemoveContent(button) {
    if (!button || button.querySelector?.(".h3-prompt-slot-tip-remove-label")) return;
    button.append(promptSlotTipRemoveIcon(), promptSlotTipRemoveLabel());
}

// 把按钮还原成"未上膛"状态（只显示 ×）。
function resetPromptSlotTipRemove(tip) {
    if (!tip) return;
    if (tip.__h3RemoveTimer) {
        globalThis.clearTimeout(tip.__h3RemoveTimer);
        tip.__h3RemoveTimer = 0;
    }
    const button = tip.querySelector?.(".h3-prompt-slot-tip-remove");
    if (!button) return;
    button.dataset.h3Armed = "";
    button.classList.remove("is-confirming");
    ensurePromptSlotTipRemoveContent(button);
    button.setAttribute("aria-label", TEXT.slotRemove);
}

// 第一下只"上膛"：按钮变红、左侧展开"删除"两字，再点一下才真的删（替代 confirm 弹窗）。
function armPromptSlotTipRemove(tip, button, delay) {
    button.dataset.h3Armed = "1";
    button.classList.add("is-confirming");
    button.setAttribute("aria-label", TEXT.slotRemoveConfirm);
    if (tip.__h3RemoveTimer) globalThis.clearTimeout(tip.__h3RemoveTimer);
    tip.__h3RemoveTimer = globalThis.setTimeout(() => {
        tip.__h3RemoveTimer = 0;
        resetPromptSlotTipRemove(tip);
    }, delay ?? PROMPT_SLOT_TIP_CONFIRM_DELAY);
}

// 浮窗里一行：左边序号、中间名字（输入框）、右边删除钮。
// 宽度不写死——按「序号 + 名字 + 删除」三段总宽算，整体跟着名字长度伸缩。
function renderPromptSlotTipEditor(tip, options) {
    const row = document.createElement("div");
    row.className = "h3-prompt-slot-tip-row";
    // 没有选项上方的 ghost 占位了：左侧序号本身就占住那一格，标题这才落在浮窗正中。
    const seq = document.createElement("span");
    seq.className = "h3-prompt-slot-tip-seq";
    seq.textContent = String(options.index || 1);
    seq.setAttribute("aria-hidden", "true");
    row.append(seq);
    const input = document.createElement("input");
    input.type = "text";
    input.className = "h3-prompt-slot-tip-input";
    input.maxLength = 40;
    input.value = String(options.name || "");
    input.placeholder = options.placeholder || TEXT.slotRenamePlaceholder;
    input.setAttribute("aria-label", TEXT.slotRenamePlaceholder);
    // 宽度写在浮窗外框上，输入框用 flex 吃掉剩余空间（min-width:0 才能被压缩出省略号）。
    const applyWidth = () => {
        tip.style.width = `${promptSlotTipWidth(input.value || input.placeholder, options)}px`;
    };
    applyWidth();
    // preview：只借这套外观（拖动时跟随光标的槽名浮窗），不参与改名 ——
    // 输入框只读且不绑任何事件，否则拖动尾巴那记 click / 失焦会顺手提交一次改名。
    const preview = Boolean(options.preview);
    if (preview) {
        input.readOnly = true;
        input.tabIndex = -1;
        input.setAttribute("aria-hidden", "true");
    } else {
        input.addEventListener("pointerdown", (event) => event.stopPropagation());
        input.addEventListener("click", (event) => event.stopPropagation());
        // 边打字边撑宽度（位置也跟着重算，箭头始终指着原按钮）。
        input.addEventListener("input", () => {
            applyWidth();
            if (promptSlotTipState.anchor) {
                positionPromptSlotTip(tip, promptSlotTipState.anchor, promptSlotTipHost(promptSlotTipState.anchor));
            }
        });
        input.addEventListener("keydown", (event) => {
            event.stopPropagation();
            if (event.key === "Enter") {
                event.preventDefault();
                input.blur();
            } else if (event.key === "Escape") {
                event.preventDefault();
                input.value = String(options.name || "");
                input.dataset.h3Cancelled = "1";
                input.blur();
            }
        });
        input.addEventListener("blur", () => {
            const cancelled = input.dataset.h3Cancelled === "1";
            hidePromptSlotTip();
            if (!cancelled) commitSlotName(options.node, input.value, options.slotId);
        });
    }

    row.append(input);
    // 只有一个槽时没有删除钮，序号格右边直接就是名字，宽度算式中也少一格。
    if (options.removable) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "h3-prompt-slot-tip-remove";
        remove.append(promptSlotTipRemoveIcon(), promptSlotTipRemoveLabel());
        remove.dataset.h3Armed = "";
        remove.setAttribute("aria-label", TEXT.slotRemove);
        // preview 时删除钮只当装饰保留：宽度算法里本来就给它留了一格，
        // 拿掉反而比悬停浮窗窄，就"不是一模一样"了；事件一律不绑，点也点不到（父级 pointer-events:none）。
        if (!preview) {
            remove.addEventListener("pointerdown", (event) => {
                event.preventDefault();
                event.stopPropagation();
            });
            remove.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (remove.dataset.h3Armed === "1") {
                    resetPromptSlotTipRemove(tip);
                    hidePromptSlotTip();
                    removePromptSlot(options.node, options.slotId);
                    return;
                }
                armPromptSlotTipRemove(tip, remove);
            });
        }
        row.append(remove);
    }
    tip.append(row);
}

// 定位：贴着按钮摆，箭头指着按钮中心；上方空间不够就翻到下面去（箭头跟着翻）。
function positionPromptSlotTip(tip, anchor, host) {
    if (!tip || !anchor?.isConnected) return;
    // 先量尺寸再定位；隐藏态（visibility:hidden）布局仍然计算，所以不会闪一下再跳位。
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    const rect = anchor.getBoundingClientRect();
    const half = width / 2;
    const gap = PROMPT_SLOT_TIP_GAP;
    let below = false;
    let flush = false;
    if (host) {
        // 坐标换算回节点局部 px（rect 是含画布缩放的屏幕 px），浮窗才能跟节点同步缩放。
        const hostRect = host.getBoundingClientRect();
        const scale = host.offsetWidth > 0 && hostRect.width > 0 ? hostRect.width / host.offsetWidth : 1;
        const safe = scale > 0.01 ? scale : 1;
        const centerX = (rect.left - hostRect.left) / safe + rect.width / safe / 2;
        const anchorTop = (rect.top - hostRect.top) / safe;
        const hostWidth = host.offsetWidth;
        // 左右夹在工具条范围内，靠边的槽位不会把浮窗顶出节点外（留一点越界余量，视觉更自然）。
        const left = hostWidth > 0
            ? Math.min(Math.max(centerX, half - 10), hostWidth - half + 10)
            : centerX;
        // 只往上摆：wrap 是 overflow:hidden + contain:paint，摆到按钮下方的部分会被直接裁掉。
        // 节点太矮、上方塞不下时贴着顶边放，并把箭头收起来（不然箭头会悬在正文中间）。
        const wrap = host.closest?.(".h3-prompt-editor-wrap");
        let top = anchorTop - height - gap;
        if (wrap) {
            const wrapRect = wrap.getBoundingClientRect();
            const headroom = (rect.top - wrapRect.top) / safe;
            if (headroom < height + gap + 2) {
                flush = true;
                top = 1 - (hostRect.top - wrapRect.top) / safe; // 换成相对工具条的坐标
            }
        }
        // 箭头指向按钮中心；浮窗被夹到边上时箭头跟着偏，但不会跑到圆角外面。
        const tipLeft = left - half;
        const arrowX = Math.min(
            Math.max(centerX - tipLeft, PROMPT_SLOT_TIP_ARROW_INSET),
            width - PROMPT_SLOT_TIP_ARROW_INSET,
        );
        tip.style.left = `${Math.round(tipLeft)}px`;
        tip.style.top = `${Math.round(top)}px`;
        tip.style.setProperty("--h3-tip-arrow-x", `${Math.round(arrowX)}px`);
    } else {
        const centerX = rect.left + rect.width / 2;
        const viewport = globalThis.innerWidth || 0;
        const left = viewport ? Math.max(half + 6, Math.min(viewport - half - 6, centerX)) : centerX;
        const above = rect.top - height - 7;
        below = above < 6;
        const top = below ? rect.bottom + 7 : above;
        const arrowX = Math.min(Math.max(centerX - (left - half), PROMPT_SLOT_TIP_ARROW_INSET), width - PROMPT_SLOT_TIP_ARROW_INSET);
        tip.style.left = `${Math.round(left)}px`;
        tip.style.top = `${Math.round(top)}px`;
        tip.style.setProperty("--h3-tip-arrow-x", `${Math.round(arrowX)}px`);
    }
    tip.classList.toggle("is-below", below);
    tip.classList.toggle("is-flush", flush);
}

function showPromptSlotTip(anchor, primary, secondary, options) {
    if (!anchor?.isConnected) return;
    const editable = Boolean(options?.editable);
    const text = String(primary || "").trim();
    if (!editable && !text) return;
    // 正在这个浮窗里输入时，重复的 hover 不该重建内容（会把焦点和已输入的文字冲掉）。
    if (promptSlotTipIsEditing()) {
        promptSlotTipState.anchor = anchor;
        promptSlotTipState.element?.classList.add("is-visible");
        return;
    }
    const host = promptSlotTipHost(anchor);
    const previous = promptSlotTipState.element;
    const tip = promptSlotTipElement(host);
    if (previous && previous !== tip) previous.classList.remove("is-visible");
    // 同一按钮、同样内容且已经露脸时不重建：指针在浮窗和按钮之间来回移动会反复 hover，
    // 重建会让宽度和位置轻微跳动（以前就是这样，看起来像"浮窗一直闪"）。
    const kind = editable ? "edit" : "text";
    const subText = String(secondary || "").trim();
    const removable = Boolean(editable && options?.removable);
    // 序号变了也要重建（删掉前面的槽后，同一个按钮的名字没变但序号变了）。
    const slotIndex = String(editable ? (options?.index || 1) : "");
    const reusable = promptSlotTipState.anchor === anchor
        && tip.classList.contains("is-visible")
        && tip.dataset.h3Kind === kind
        && tip.dataset.h3Text === text
        && tip.dataset.h3Sub === subText
        && tip.dataset.h3Removable === (removable ? "1" : "")
        && tip.dataset.h3Index === slotIndex
        && tip.childElementCount > 0;
    if (!reusable) {
        resetPromptSlotTipRemove(tip);
        tip.classList.toggle("is-interactive", editable);
        tip.dataset.h3Kind = kind;
        tip.dataset.h3Text = text;
        tip.dataset.h3Sub = subText;
        tip.dataset.h3Removable = removable ? "1" : "";
        tip.dataset.h3Index = slotIndex;
        tip.textContent = "";
        if (editable) {
            renderPromptSlotTipEditor(tip, options);
        } else {
            // 纯文本提示不按内容定宽，交给 CSS（清掉上一次编辑态留下的行内宽度）。
            tip.style.width = "";
            const main = document.createElement("span");
            main.className = "h3-prompt-slot-tip-main";
            main.textContent = text;
            tip.append(main);
            if (subText) {
                const sub = document.createElement("span");
                sub.className = "h3-prompt-slot-tip-sub";
                sub.textContent = subText;
                tip.append(sub);
            }
        }
    }
    promptSlotTipState.anchor = anchor;
    promptSlotTipState.element = tip;
    tip.classList.add("is-visible");
    // 挂上可见 + 监听指针之后，尺寸才是最终值；量完再定位。
    startPromptSlotTipHoverWatch();
    positionPromptSlotTip(tip, anchor, host);
}

// 统一入口：永远带上 button 上存的 options，避免某条调用路径漏传 options 导致浮窗变成"纯文本"形态
//（曾经就是删除角标的 pointerleave 漏传 options，同一个槽位出现两种浮窗）。
function showPromptSlotTipFor(button) {
    if (!button?.dataset) return;
    showPromptSlotTip(button, button.dataset.tipPrimary, button.dataset.tipSecondary, button.__h3TipOptions);
}

function bindPromptSlotTip(button, primary, secondary, options) {
    if (!button?.dataset) return;
    // 文案存 dataset 而不是闭包，这样同一元素可以重复调用（名称按钮会复用），也不会累积监听器。
    button.dataset.tipPrimary = String(primary || "");
    button.dataset.tipSecondary = String(secondary || "");
    // options 每次刷新（槽名会变），但监听器只绑一次。
    button.__h3TipOptions = options || null;
    if (button.__h3TipBound) return;
    button.__h3TipBound = true;
    button.addEventListener("pointerenter", () => {
        clearPromptSlotTipTimer();
        // 拖动排序时指针会一路扫过别的槽位：浮窗一律不弹，否则会跟着拖动乱闪、还挡住光标。
        if (promptSlotDragState.active) return;
        showPromptSlotTipFor(button);
    });
    button.addEventListener("pointerleave", scheduleHidePromptSlotTip);
    button.addEventListener("pointerdown", hidePromptSlotTip);
}

function slotDragSegments(group) {
    return Array.from(group?.querySelectorAll?.(".h3-prompt-slot-segment") || []);
}

function clearPromptSlotDropMarks(group) {
    slotDragSegments(group).forEach((button) => {
        button.classList.remove("is-drop-before", "is-drop-after", "is-drop-home");
    });
}

// 指针落在哪条缝上：从左往右比每格的中线，第一个中线在指针右边的就是插入点。
// 只比横坐标——拖出槽位条（拖到编辑器里）也能照常定位，手感更像"拿起来放"。
function promptSlotDropIndex(group, clientX) {
    const buttons = slotDragSegments(group);
    for (let index = 0; index < buttons.length; index += 1) {
        const rect = buttons[index].getBoundingClientRect?.();
        if (!rect) continue;
        if (clientX < rect.left + rect.width / 2) return index;
    }
    return buttons.length;
}

// 光标只画"真的会改变顺序"的那条缝：插回自己前面/后面等于没动，那两处不画光标，
// 改成让原位那格恢复原尺寸并高亮 —— 一眼就知道"松手不会移动"。
// 注意：原位的 scale 是绕中心缩的，中线不动，所以这条判定不会被缩小后的矩形带偏。
function updatePromptSlotDropMark() {
    const state = promptSlotDragState;
    if (!state.active || !state.group) return;
    clearPromptSlotDropMarks(state.group);
    const index = promptSlotDropIndex(state.group, state.lastX);
    state.dropIndex = index;
    const buttons = slotDragSegments(state.group);
    if (!buttons.length) return;
    // 浮窗挂在插入光标上，光标算在哪儿浮窗就在哪儿：同一次调用里一起更新，不会各算各的。
    promptSlotDragTipPlace(state.group, index, buttons);
    if (index === state.fromIndex || index === state.fromIndex + 1) {
        state.button?.classList.add("is-drop-home");
        return;
    }
    if (index >= buttons.length) buttons[buttons.length - 1].classList.add("is-drop-after");
    else buttons[index].classList.add("is-drop-before");
}

function promptSlotDragEdgeStep() {
    const state = promptSlotDragState;
    const group = state.group;
    if (!group) return 0;
    // 没溢出就没什么可滚的（14 槽以内整条都在视口里）。
    if (!(group.scrollWidth > group.clientWidth + 1)) return 0;
    const rect = group.getBoundingClientRect?.();
    if (!rect) return 0;
    if (state.lastX < rect.left + SLOT_DRAG_EDGE_BAND) return -SLOT_DRAG_EDGE_STEP;
    if (state.lastX > rect.right - SLOT_DRAG_EDGE_BAND) return SLOT_DRAG_EDGE_STEP;
    return 0;
}

// 贴边自动横滚：滚完要用同一个 clientX 重算插入点，否则光标会停在滚走前的位置。
function promptSlotDragScrollTick() {
    const state = promptSlotDragState;
    state.raf = 0;
    if (!state.active || !state.group) return;
    const step = promptSlotDragEdgeStep();
    if (!step) return;
    const before = state.group.scrollLeft;
    state.group.scrollLeft = before + step;
    // 已经顶到两端就停下，别让 rAF 空转（指针不动时不会有人再叫醒它）。
    if (state.group.scrollLeft === before) return;
    updatePromptSlotDropMark();
    state.raf = globalThis.requestAnimationFrame?.(promptSlotDragScrollTick) || 0;
}

function startPromptSlotDragScroll() {
    const state = promptSlotDragState;
    if (state.raf || !promptSlotDragEdgeStep()) return;
    state.raf = globalThis.requestAnimationFrame?.(promptSlotDragScrollTick) || 0;
}

function detachPromptSlotDragListeners() {
    globalThis.document?.removeEventListener?.("pointermove", onPromptSlotDragMove, true);
    globalThis.document?.removeEventListener?.("pointerup", onPromptSlotDragEnd, true);
    globalThis.document?.removeEventListener?.("pointercancel", onPromptSlotDragCancel, true);
}

function finishPromptSlotDrag() {
    const state = promptSlotDragState;
    detachPromptSlotDragListeners();
    if (state.raf) {
        globalThis.cancelAnimationFrame?.(state.raf);
        state.raf = 0;
    }
    promptSlotDragTipUnmount();
    state.button?.classList.remove("is-dragging");
    clearPromptSlotDropMarks(state.group);
    state.group?.classList.remove("is-reordering");
    state.pending = false;
    state.active = false;
    state.node = null;
    state.button = null;
    state.group = null;
    state.pointerId = 0;
    state.slotId = 0;
    state.fromIndex = -1;
    state.dropIndex = -1;
}

function onPromptSlotDragMove(event) {
    const state = promptSlotDragState;
    if (!state.pending || event.pointerId !== state.pointerId) return;
    // 槽位条被别处重建过（切槽、保存回写、新增槽）：手里这格已经不在 DOM 上，收工。
    if (!state.group?.isConnected || !state.button?.isConnected) {
        finishPromptSlotDrag();
        return;
    }
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    if (!state.active) {
        if (Math.abs(event.clientX - state.startX) < SLOT_DRAG_THRESHOLD) return;
        state.active = true;
        state.button.classList.add("is-dragging");
        state.group.classList.add("is-reordering");
        hidePromptSlotTip();
        // [实验] 拿起来的同时挂出槽名浮窗（位置由插入光标决定，见 promptSlotDragTipPlace）。
        promptSlotDragTipMount(state.node, state.slotId);
        try {
            // 抓住指针：拖出按钮、拖出节点都能继续收到移动与松开。
            state.button.setPointerCapture?.(event.pointerId);
        } catch {
            // 捕获失败也不影响功能 —— document 捕获阶段的监听照样能收到事件。
        }
    }
    updatePromptSlotDropMark();
    startPromptSlotDragScroll();
}

function onPromptSlotDragEnd(event) {
    const state = promptSlotDragState;
    if (!state.pending || event.pointerId !== state.pointerId) return;
    const moved = state.active;
    const node = state.node;
    const slotId = state.slotId;
    const dropIndex = state.dropIndex;
    const button = state.button;
    // 重排会整条重画，位置信息必须在重画前落袋（按 slotId 记，重画后下标已变）。
    const reflowFrom = moved ? capturePromptSlotOffsets(state.group) : null;
    try {
        button?.releasePointerCapture?.(event.pointerId);
    } catch {
        // 没捕获成功时释放会抛，忽略。
    }
    finishPromptSlotDrag();
    // 没越过阈值 = 普通点击，交给 click 去切槽。
    if (!moved) return;
    // 拖完松手：浏览器紧接着派发的那记 click 属于这次拖动，先标记好让 click 吞掉。
    state.justDragged = true;
    if (state.clearTimer) globalThis.clearTimeout(state.clearTimer);
    state.clearTimer = globalThis.setTimeout(() => {
        state.clearTimer = 0;
        state.justDragged = false;
    }, SLOT_DRAG_CLICK_GUARD_MS);
    if (node && dropIndex >= 0) movePromptSlot(node, slotId, dropIndex);
    // 落位后补一段位移动画：不然"松手 = 一帧换好"，看不出谁挪到了哪儿。
    if (reflowFrom) animatePromptSlotReflow(node?.__h3PromptSlotSwitch, reflowFrom, slotId);
}

function onPromptSlotDragCancel(event) {
    const state = promptSlotDragState;
    if (!state.pending || event.pointerId !== state.pointerId) return;
    finishPromptSlotDrag();
}

// 按下数字段：先只登记。位移过阈值才升级成拖动，单击（没动）仍然走 togglePromptSlot。
function beginPromptSlotDrag(node, event, button, slotId, index) {
    if (event.button !== 0) return;
    const state = promptSlotDragState;
    // 上一轮翻号还没走完就又拖起来：先把定时器撤掉（否则它会在旧节点上翻一轮）。
    cancelPromptSlotRoll();
    if (state.clearTimer) {
        globalThis.clearTimeout(state.clearTimer);
        state.clearTimer = 0;
    }
    // 上一次没收到 pointerup 的残留（例如拖出窗口松手）先清掉，免得监听器叠起来。
    finishPromptSlotDrag();
    state.pending = true;
    state.justDragged = false;
    state.node = node;
    state.button = button;
    state.group = node?.__h3PromptSlotSwitch || button?.parentElement || null;
    state.pointerId = event.pointerId;
    state.slotId = Number(slotId);
    state.fromIndex = index;
    state.dropIndex = index;
    state.startX = event.clientX;
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    globalThis.document?.addEventListener?.("pointermove", onPromptSlotDragMove, true);
    globalThis.document?.addEventListener?.("pointerup", onPromptSlotDragEnd, true);
    globalThis.document?.addEventListener?.("pointercancel", onPromptSlotDragCancel, true);
}

// 拖动尾巴上的那记 click：吃掉一次就复位，正常的点击不受影响。
function promptSlotDragConsumeClick() {
    if (!promptSlotDragState.justDragged) return false;
    promptSlotDragState.justDragged = false;
    return true;
}

// 记下重排前每格的位置**和序号**（按 slotId，不信下标——重排后下标全变了）。
// 用 offsetLeft 而不是 getBoundingClientRect：读的是布局位置，不受"被拖那格 scale(.84)"
// 和槽位条内部横滚的影响，前后两次才有可比性。
function capturePromptSlotOffsets(group) {
    const offsets = new Map();
    slotDragSegments(group).forEach((button, position) => {
        const key = String(button.dataset?.slotId ?? "");
        if (key) offsets.set(key, { left: button.offsetLeft, index: position });
    });
    return offsets;
}

function cancelPromptSlotRoll() {
    if (promptSlotRollState.timer) {
        globalThis.clearTimeout(promptSlotRollState.timer);
        promptSlotRollState.timer = 0;
    }
    if (promptSlotRollState.raf) {
        (globalThis.cancelAnimationFrame || globalThis.clearTimeout)(promptSlotRollState.raf);
        promptSlotRollState.raf = 0;
    }
    // 数值步进走到一半被打断（又拖起来 / 又落位）：把它收回到终点号，别停在中间值上。
    const finish = promptSlotRollState.finish;
    promptSlotRollState.finish = null;
    finish?.();
}

// 直接把格子上的数字写成指定值（不带动画）：位移开始前把序号摆回"它还站在哪儿"的那个号。
function setPromptSlotLabel(button, value) {
    const label = button?.querySelector?.(".h3-prompt-slot-segment-label");
    if (!label) return;
    label.classList.remove("is-rolling");
    label.textContent = String(value);
}

// 数值步进：只给"被拖的那一格"用 —— 10 → 5 就是 10、9、8、7、6、5 一个个数跳过去，
// 不是在两位号之间上下滚。被它推开的格子仍走上面的两行翻号（用户要求先不动那边）。
// 【宽度】和两行翻号同一套契约：隐藏占位盒写终点号负责撑宽度，正在跳的数字绝对定位叠在上面、
// 不参与排版 —— 于是跳号期间这一格就是终点号的宽度，整条槽位条的总长不变。
// 【溢出】占位盒按终点号定宽，反向（5 → 10）时终点号更宽，不吃亏；正向（10 → 5）头几步还是
// 两位数，会比占位盒宽一点点 —— 所以数值模式放开 label 的 overflow（is-counting），
// 宁可让数字多露两个像素，也不要把它裁成半个字。
function countPromptSlotLabel(button, from, to) {
    const label = button?.querySelector?.(".h3-prompt-slot-segment-label");
    if (!label || from === to) return;
    const total = Math.abs(to - from);
    const dir = to > from ? 1 : -1;
    // 每步停留恒定：10 步以内 60ms，超过 10 步降到 50ms（长跨度不至于拖太久）。
    const duration = total * (total > SLOT_ROLL_FAST_FROM ? SLOT_ROLL_FAST_STEP_MS : SLOT_ROLL_STEP_MS);
    const sizer = document.createElement("span");
    sizer.className = "h3-prompt-slot-segment-roll-sizer";
    sizer.textContent = String(to);
    sizer.setAttribute("aria-hidden", "true");
    const count = document.createElement("span");
    count.className = "h3-prompt-slot-segment-count";
    count.textContent = String(from);
    label.classList.remove("is-rolling");
    label.classList.add("is-counting");
    label.textContent = "";
    label.append(sizer, count);
    // 帧驱动：按真实时间算进度，再换算成"已经跳过几个数" —— 高刷屏和 60Hz 都是同一段时长。
    const raf = globalThis.requestAnimationFrame
        ? (fn) => globalThis.requestAnimationFrame(fn)
        : (fn) => globalThis.setTimeout(fn, 16);
    const started = Date.now();
    let shown = 0;
    // 收尾 = 摘掉计数结构、落回纯文本终点号（也供 cancelPromptSlotRoll 打断时复用）。
    const settle = () => {
        if (promptSlotRollState.finish === settle) promptSlotRollState.finish = null;
        label.classList.remove("is-counting");
        label.textContent = String(to);
    };
    promptSlotRollState.finish = settle;
    const tick = () => {
        const progress = Math.min(Math.max(Date.now() - started, 0) / duration, 1);
        const reached = Math.round(progress * total);
        if (reached !== shown) {
            shown = reached;
            count.textContent = String(from + dir * reached);
        }
        if (progress < 1) {
            promptSlotRollState.raf = raf(tick);
            return;
        }
        promptSlotRollState.raf = 0;
        settle();
    };
    tick();
}

// 序号翻动：两格数字排开、整体滑过一格 —— 原号在前、终点号在后，滑过去就把终点号顶进视口。
// 【方向】dir = 数字的滑动方向：'left' / 'right' 走横向（两层左右排开），其余沿 y 轴向上。
// 被推开的格子走横向，且方向由"它自己被往哪边推"决定（见 animatePromptSlotReflow）：
// 格子往左滑 → 数字往右切，格子往右滑 → 数字往左切，像被推开的物体带出反方向的惯性。
// 【宽度】两层数字**都不参与排版**（绝对定位叠在同一个行盒上），真正撑出这一格宽度的是
// 一个隐藏的"终点号"占位 —— 于是翻号期间这一格就是终点号的宽度，而不是"两层里更宽的那个"。
// 早先两层是普通块级堆叠，12→3 时这一格会先撑成两位数宽、翻完再缩回去，
// 整条槽位条就跟着"变长又缩回"（槽位条总宽本该恒定：序号集合没变，只是换了位置）。
// 步进用 -100%（= 一格）而不是 -50%：占位盒只有一格大，-100% 正好滑过一格，
// 尺寸只由 --h3-slot-label-line 和终点号宽度两处控制，缩放/字号变了也不会错位。
function rollPromptSlotLabel(button, from, to, dir) {
    const label = button?.querySelector?.(".h3-prompt-slot-segment-label");
    if (!label || from === to) return;
    const horizontal = dir === "left" || dir === "right";
    // 往左切 = [原号, 终点号] 从 0 滑到 -100%（终点号从右边顶进来）；
    // 往右切 = [终点号, 原号] 从 -100% 滑回 0（先把原号顶进视口，再往右把终点号请出来）。
    const order = horizontal && dir === "right" ? [to, from] : [from, to];
    const roll = document.createElement("span");
    roll.className = "h3-prompt-slot-segment-roll";
    if (horizontal) roll.classList.add("is-x");
    const sizer = document.createElement("span");
    sizer.className = "h3-prompt-slot-segment-roll-sizer";
    sizer.textContent = String(to);
    sizer.setAttribute("aria-hidden", "true");
    roll.append(sizer);
    order.forEach((value, index) => {
        const cell = document.createElement("span");
        cell.className = "h3-prompt-slot-segment-roll-cell";
        cell.textContent = String(value);
        // 第二格排在下一格的位置上，靠 label 的 overflow:hidden 先裁掉，滑动时才露出来。
        if (horizontal) cell.style.left = index ? "100%" : "0px";
        else cell.style.top = index ? "var(--h3-slot-label-line)" : "0px";
        roll.append(cell);
    });
    label.classList.add("is-rolling");
    label.textContent = "";
    label.append(roll);
    // 起点先在"无过渡"下落定，再放开过渡：少了中间这次回流，浏览器会把两次写合并成一帧，直接跳号。
    const axis = horizontal ? "X" : "Y";
    const start = horizontal && dir === "right" ? -100 : 0;
    const end = start === 0 ? -100 : 0;
    roll.style.transition = "none";
    roll.style.transform = `translate${axis}(${start}%)`;
    void roll.offsetWidth;
    roll.style.transition = `transform ${SLOT_ROLL_MS}ms cubic-bezier(.2,.72,.24,1)`;
    roll.style.transform = `translate${axis}(${end}%)`;
    roll.addEventListener("transitionend", () => {
        label.classList.remove("is-rolling");
        label.textContent = String(to);
    }, { once: true });
}

// 松手落位的过渡（FLIP）：整条重画成新按钮，位移本来是一帧到位的，看不出"换位"。
// 先把每格挪回旧位置（无过渡），强制回流落定，再放开过渡让它自己滑到新位置。
// 【时机】两拨格子不一样（2026-12-13 用户分两次定）：
//   · 被推开的格子 —— 翻号和"被推开"**同时**开始，边滑边滚，不必等位移结束；
//   · 被拖起来的那格 —— 先滑到位（写回原号），到位后才开始数值步进（10,9,8…），
//     它是全场焦点，先落位再变号才看得出"我把哪个搬到了哪儿"。
function animatePromptSlotReflow(group, before, draggedSlotId) {
    if (!before?.size) return;
    cancelPromptSlotRoll();
    const steps = [];
    slotDragSegments(group).forEach((button, index) => {
        const prev = before.get(String(button.dataset?.slotId ?? ""));
        if (!prev) return;
        const delta = prev.left - button.offsetLeft;
        const changed = prev.index !== index;
        // 位置和序号都没变 = 这一格原地没动，一点都不碰它（不白加内联样式）。
        if (!delta && !changed) return;
        if (changed) {
            const step = String(button.dataset?.slotId ?? "") === String(draggedSlotId ?? "");
            if (step) {
                // 位移期间先显示原序号：它此刻正从旧位置滑向新位置，写着新号会像"穿错了衣服"。
                setPromptSlotLabel(button, prev.index + 1);
                steps.push({ button, from: prev.index + 1, to: index + 1 });
            } else {
                // 推开的格子当场开滚：和它自己这一段位移同一帧起步，滚号 190ms、位移 240ms，
                // 数字先安定、位置随后停稳。
                // 数字往哪边切 = 格子被往哪边推的**反方向**（delta > 0 说明旧位置在右边、
                // 现在滑到了左边，即"被向左推"，那就让数字向右切）。
                rollPromptSlotLabel(button, prev.index + 1, index + 1, delta < 0 ? "left" : "right");
            }
        }
        if (!delta) return;
        button.style.transition = "none";
        button.style.transform = `translateX(${delta}px)`;
        void button.offsetWidth;            // 让"起点"真的落定，否则下面这步不会产生过渡
        button.style.transition = `transform ${SLOT_REFLOW_MS}ms cubic-bezier(.2,.72,.24,1)`;
        button.style.transform = "";
        button.addEventListener("transitionend", () => {
            // 清掉内联样式，把 transform/transition 交还给 CSS（悬停、下次拖动都靠它）
            button.style.transition = "";
            button.style.transform = "";
        }, { once: true });
    });
    // 只有被拖那格要等位移走完 —— 它走数值步进，两步之间隔着 SLOT_REFLOW_MS。
    if (!steps.length) return;
    promptSlotRollState.timer = globalThis.setTimeout(() => {
        promptSlotRollState.timer = 0;
        steps.forEach(({ button, from, to }) => countPromptSlotLabel(button, from, to));
    }, SLOT_REFLOW_MS);
}

// ─── [实验] 拖动浮窗：挂载 / 摆位到插入光标 / 卸下 ──────────────────────────
// **外观刻意和悬停浮窗走同一条渲染路径**（renderPromptSlotTipEditor：序号 + 名字 + 删除钮 +
// 同一套 promptSlotTipWidth 宽度算法），所以字号、内边距、圆角、宽度、箭头全都一模一样，
// 只有 preview:true 这点差别：不绑事件、input 只读，绝不是"另做了一个小气泡"。
// 仍然单独一个元素而不是借用悬停浮窗：悬停浮窗的定位逻辑全绑在"按钮矩形 + 左右夹紧"上，
// 让它挂到插入光标上会把两套坐标混在一起，出问题也难查。
//
// 【尺寸】悬停浮窗长在节点 DOM 里，跟着画布一起被 CSS 缩放；挂到 body 的 fixed 浮窗不缩放，
// 于是"同样的 CSS px"在视觉上就比悬停浮窗小一圈（画布放大时尤其明显）。
// 所以这里用和 positionPromptSlotTip 同一套算法（rect 宽 / offsetWidth）现场量出缩放系数，
// 给浮窗补一个 scale() —— 外观才真的和 hover 一致，且不依赖任何框架内部变量。
function promptSlotDragTipScale(group) {
    const rect = group?.getBoundingClientRect?.();
    const base = group?.offsetWidth || 0;
    if (!rect || !base) return 1;
    const scale = rect.width / base;
    return Number.isFinite(scale) && scale > 0.05 ? scale : 1;
}

function promptSlotDragTipMount(node, slotId) {
    if (!SLOT_DRAG_TIP_FOLLOW) return;
    const slots = promptSlots(node) || [];
    const index = slots.findIndex((item) => Number(item?.id) === Number(slotId));
    if (index < 0) return;
    const slot = slots[index];
    let tip = promptSlotDragTipState.element;
    if (!tip?.isConnected) {
        tip = document.createElement("div");
        tip.className = "h3-prompt-slot-tip is-fixed is-following";
        tip.setAttribute("role", "tooltip");
        tip.setAttribute("aria-hidden", "true");
        document.body.append(tip);
        promptSlotDragTipState.element = tip;
    }
    tip.classList.remove("is-below");
    tip.textContent = "";
    renderPromptSlotTipEditor(tip, {
        node,
        slotId: slot?.id,
        name: String(slot?.name || ""),
        placeholder: `${TEXT.slotDefaultName}${index + 1}`,
        removable: slots.length > 1,
        index: index + 1,
        preview: true,
    });
    // 内容变了宽度也会变：缩放系数与 y 轴都得按新尺寸重算一次（每次拖动只算一次）。
    promptSlotDragTipState.scale = promptSlotDragTipScale(promptSlotDragState.group);
    promptSlotDragTipState.lockedTop = null;
    tip.style.transform = `scale(${promptSlotDragTipState.scale})`;
    tip.classList.add("is-visible");
}

// 插入光标的横坐标（屏幕 px）：插在某格前面就贴它的左缘，插在末尾就贴最后一格的右缘，
// 和 CSS 里 is-drop-before::before / is-drop-after::after 的 ±1px 对得上。
function promptSlotDragTipCaretX(index, buttons) {
    if (!buttons?.length) return null;
    const atEnd = index >= buttons.length;
    const target = buttons[Math.min(Math.max(index, 0), buttons.length - 1)];
    const rect = target?.getBoundingClientRect?.();
    if (!rect) return null;
    return atEnd ? rect.right + 1 : rect.left - 1;
}

// 浮窗是"插入光标的内容"：横向跟着光标（不是指针），纵向定死在槽位条上方那句高度。
// 指针在同一格内部、同一格左右半边之间来回晃时，插入点没变 → 浮窗一格都不动。
function promptSlotDragTipPlace(group, index, buttons) {
    const tip = promptSlotDragTipState.element;
    if (!tip?.isConnected || !tip.classList.contains("is-visible")) return;
    const caretX = promptSlotDragTipCaretX(index, buttons);
    if (caretX == null) return;
    const scale = promptSlotDragTipState.scale || 1;
    // offsetWidth/Height 是缩放前的布局尺寸，夹进视口要用它的视觉尺寸。
    const rawWidth = tip.offsetWidth || 0;
    const width = rawWidth * scale;
    const height = (tip.offsetHeight || 0) * scale;
    const gap = SLOT_DRAG_TIP_GAP * scale;
    const viewW = globalThis.innerWidth || 0;
    const viewH = globalThis.innerHeight || 0;
    if (promptSlotDragTipState.lockedTop == null) {
        const bar = group?.getBoundingClientRect?.();
        // 竖向上方塞不下（节点贴着窗口顶）才翻到槽位条下面，此时箭头朝上。
        let top = bar ? bar.top - height - gap : 6;
        if (top < 6) {
            top = (bar ? bar.bottom : 0) + gap;
            tip.classList.add("is-below");
        } else {
            tip.classList.remove("is-below");
        }
        if (viewH && top + height > viewH - 6) top = Math.max(viewH - height - 6, 6);
        promptSlotDragTipState.lockedTop = Math.round(top);
    }
    // 水平居中于插入光标再夹进视口；箭头指回光标，被夹到边上时箭头也跟着偏。
    let left = caretX - width / 2;
    if (viewW) left = Math.min(left, viewW - width - 6);
    left = Math.max(left, 6);
    // 夹紧算的是屏幕 px，--h3-tip-arrow-x 吃的是浮窗自己的（缩放前）px，所以要除回 scale。
    const arrowX = Math.min(Math.max((caretX - left) / scale, 10), Math.max(rawWidth - 10, 10));
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${promptSlotDragTipState.lockedTop}px`;
    tip.style.setProperty("--h3-tip-arrow-x", `${Math.round(arrowX)}px`);
}

function promptSlotDragTipUnmount() {
    const tip = promptSlotDragTipState.element;
    if (!tip) return;
    tip.classList.remove("is-visible");
    promptSlotDragTipState.lockedTop = null;
    // 元素留着复用（下次拖动只改字），先挪出视口，免得淡出过程中停在原位挡视线。
    tip.style.left = "-9999px";
    tip.style.top = "-9999px";
}
// ─── [实验] 结束 ──────────────────────────────────────────────────────────

function syncSlotNameButton(node) {
    const nameGroup = node?.__h3PromptSlotNameGroup;
    const slot = activeSlot(node);
    if (!nameGroup || !slot || nameGroup.classList.contains("is-editing")) return;
    nameGroup.textContent = "";
    const label = document.createElement("span");
    label.className = "h3-prompt-slot-name-label";
    label.textContent = slotDisplayName(node, slot);
    nameGroup.append(label);
    bindPromptSlotTip(nameGroup, label.textContent, "", {
        editable: true,
        node,
        slotId: slot.id,
        name: String(slot.name || ""),
        placeholder: slotDisplayName(node, slot),
        removable: (promptSlots(node) || []).length > 1,
        index: Math.max(0, (promptSlots(node) || []).indexOf(slot)) + 1,
    });
}

function commitSlotName(node, value, slotId) {
    const slots = promptSlots(node) || [];
    const target = slotId == null
        ? activeSlot(node)
        : slots.find((slot) => Number(slot?.id) === Number(slotId));
    if (!target) return;
    const next = String(value || "").trim().slice(0, 40);
    // 名字没变就别重建工具条：重建会让当前 hover 的按钮被销毁，浮窗跟着闪断。
    if (String(target.name || "") === next) return;
    target.name = next;
    syncSlotNameButton(node);
    syncPromptSourceButton(node);
    app.graph?.change?.();
}

function beginSlotNameEdit(node) {
    const nameGroup = node?.__h3PromptSlotNameGroup;
    const slot = activeSlot(node);
    if (!nameGroup || !slot || nameGroup.classList.contains("is-editing")) return;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "h3-prompt-slot-name-input";
    input.value = String(slot.name || "");
    input.placeholder = slotDisplayName(node, slot);
    input.maxLength = 40;
    nameGroup.textContent = "";
    nameGroup.classList.add("is-editing");
    nameGroup.append(input);
    input.addEventListener("pointerdown", (event) => event.stopPropagation());
    input.addEventListener("click", (event) => event.stopPropagation());
    input.addEventListener("keydown", (event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
            event.preventDefault();
            input.blur();
        } else if (event.key === "Escape") {
            event.preventDefault();
            input.value = String(slot.name || "");
            input.blur();
        }
    });
    input.addEventListener("blur", () => {
        nameGroup.classList.remove("is-editing");
        commitSlotName(node, input.value);
    });
    requestAnimationFrame(() => {
        input.focus();
        input.select();
    });
}

function syncPromptSourceButton(node) {
    const slotGroup = node?.__h3PromptSlotSwitch;
    const sourceGroup = node?.__h3PromptSourceSwitch;
    if (!slotGroup || !sourceGroup) return;
    const slots = promptSlots(node) || [];
    const activeId = activeSlotId(node);
    const source = promptSourceMode(node);
    slotGroup.textContent = "";
    hidePromptSlotTip();
    const activeSlotData = slots.find((slot) => Number(slot?.id) === activeId) || null;
    if (activeSlotData) {
        const nameGroup = document.createElement("button");
        nameGroup.type = "button";
        nameGroup.className = "h3-prompt-slot-name";
        const activeName = String(activeSlotData.name || "").trim();
        const activeIndex = slots.indexOf(activeSlotData);
        nameGroup.textContent = activeName || `${TEXT.slotDefaultName}${activeIndex + 1}`;
        nameGroup.setAttribute("aria-label", `${nameGroup.textContent} \u00b7 ${TEXT.slotRenameHint}`);
        bindPromptSlotTip(nameGroup, nameGroup.textContent, "", {
            editable: true,
            node,
            slotId: activeSlotData.id,
            name: activeName,
            placeholder: nameGroup.textContent,
            removable: slots.length > 1,
            index: activeIndex + 1,
        });
        node.__h3PromptSlotNameGroup = nameGroup;
        nameGroup.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            event.stopPropagation();
        });
        nameGroup.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            // 拖完松手顺带的那记 click 不能顺手把改名框打开（指针常正好停在这一格上）。
            if (promptSlotDragConsumeClick()) return;
            beginSlotNameEdit(node);
        });
        slotGroup.append(nameGroup);
    }
    slots.forEach((slot, index) => {
        const active = Number(slot?.id) === activeId;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "h3-prompt-slot-segment"
            + (active ? " is-active" : "")
            + (!slotDocHasContent(slot, source) ? " is-empty" : "");
        button.dataset.slotId = String(slot?.id ?? "");
        const name = String(slot?.name || "").trim();
        const defaultName = `${TEXT.slotDefaultName}${index + 1}`;
        const tipPrimary = name || defaultName;
        button.setAttribute("aria-label", tipPrimary);
        button.setAttribute("aria-pressed", active ? "true" : "false");
        // 删除入口统一收到浮窗右上角：浮窗比按钮本身宽裕得多，也不再有角标压数字的问题。
        bindPromptSlotTip(button, tipPrimary, "", {
            editable: true,
            node,
            slotId: slot?.id,
            name,
            placeholder: defaultName,
            removable: slots.length > 1,
            index: index + 1,
        });
        const label = document.createElement("span");
        label.className = "h3-prompt-slot-segment-label";
        label.textContent = String(index + 1);
        button.append(label);
        button.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            event.stopPropagation();
            // 拖拽排序的起点：按下只做登记，横向移动过阈值才真的进拖动。
            beginPromptSlotDrag(node, event, button, slot?.id, index);
        });
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            // 刚拖完松手带出来的那记 click 是拖动的尾巴，吞掉，不然会切到指针底下的槽。
            if (promptSlotDragConsumeClick()) return;
            if (!active) togglePromptSlot(node, Number(slot?.id));
        });
        slotGroup.append(button);
    });
    const canAdd = slots.length < MAX_PROMPT_SLOTS;
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "h3-prompt-slot-add" + (canAdd ? "" : " is-full");
    addButton.textContent = "+";
    const addTip = canAdd ? TEXT.slotAdd : TEXT.slotAddFull;
    addButton.setAttribute("aria-label", addTip);
    // 满额时也只用一行文案，避免同一个浮窗出现"标题 + 副标题"的第二种长相。
    bindPromptSlotTip(addButton, canAdd ? addTip : `${addTip} (${slots.length}/${MAX_PROMPT_SLOTS})`, "");
    addButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
    });
    addButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        // 拖到最右端松手时指针常压在加号上：那记 click 属于拖动，别顺势多开一个槽。
        if (promptSlotDragConsumeClick()) return;
        if (canAdd) addPromptSlot(node);
    });
    slotGroup.append(addButton);

    sourceGroup.textContent = "";
    [PROMPT_SOURCE_ORIGINAL, PROMPT_SOURCE_OPTIMIZED].forEach((sourceKey) => {
        const active = source === sourceKey;
        const empty = sourceKey === PROMPT_SOURCE_OPTIMIZED && !slotDocHasContent(activeSlot(node), sourceKey);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "h3-prompt-source-segment"
            + (active ? " is-active" : "")
            + (empty ? " is-empty" : "");
        button.textContent = sourceKey === PROMPT_SOURCE_ORIGINAL ? TEXT.promptSourceOriginal : TEXT.promptSourceOptimized;
        if (empty) bindPromptSlotTip(button, TEXT.promptSourceEmptyHint, "");
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            event.stopPropagation();
        });
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            // 拖到最右端松手可能正好落在这组上：别把那记 click 当成切换原文/优化后。
            if (promptSlotDragConsumeClick()) return;
            if (!active) togglePromptSource(node, sourceKey);
        });
        sourceGroup.append(button);
    });
}

function syncPromptViewButton(node) {
    const button = node?.__h3PromptViewButton;
    if (!button) return;
    const raw = isRawPromptMode(node);
    const label = raw ? TEXT.showStructuredPrompt : TEXT.showRawPrompt;
    button.textContent = raw ? "@" : "</>";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", raw ? "true" : "false");
    // The icon already communicates the current view. Keep the button's
    // visual treatment identical in both modes instead of adding a colored
    // active border in raw-prompt mode.
    button.classList.remove("is-active");
}

function togglePromptView(node) {
    const editor = node?.__h3Editor;
    if (!editor) return;
    const raw = isRawPromptMode(node);
    if (!raw) syncPromptFromEditor(node, false);
    else if (node.__h3RawPromptNeedsSync) syncPromptFromEditor(node, false);
    setPromptViewMode(node, raw ? PROMPT_VIEW_STRUCTURED : PROMPT_VIEW_RAW);
    node.__h3RawPromptNeedsSync = false;
    renderEditorFromNode(node, true);
    syncEditorMode(node);
    editor.focus({ preventScroll: true });
    setEditorCaretAtEnd(editor);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
}

function normalizePromptOptimizerSettings(value) {
    const source = value && typeof value === "object" ? value : {};
    const requestedFormat = String(source.api_format || "openai").toLowerCase();
    const apiFormat = ["openai", "responses", "gemini", "ollama"].includes(requestedFormat) ? requestedFormat : "openai";
    const requestedLanguage = String(source.language || "en").toLowerCase();
    const language = ["en", "zh"].includes(requestedLanguage) ? requestedLanguage : "en";
    const rawGuideMap = source.prompt_guide_by_language && typeof source.prompt_guide_by_language === "object"
        ? source.prompt_guide_by_language
        : {};
    const promptGuideByLanguage = {};
    for (const key of ["en", "zh"]) {
        const rawGuide = String(rawGuideMap[key] || "").trim();
        if (rawGuide) promptGuideByLanguage[key] = canonicalPromptGuideForLanguage(rawGuide, key);
    }
    return {
        api_format: apiFormat,
        api_url: String(source.api_url || "").trim(),
        api_key: String(source.api_key || ""),
        model: String(source.model || "").trim(),
        language,
        prompt_guide_by_language: promptGuideByLanguage,
        read_media: asBoolean(source.read_media, false),
        optimize_on_run: asBoolean(source.optimize_on_run, false),
        unload_ollama_after_optimize: asBoolean(source.unload_ollama_after_optimize, true),
    };
}

function promptOptimizerNodes() {
    return (app.graph?._nodes || []).filter((node) => isTarget(node));
}

function syncPromptOptimizerNodes() {
    for (const node of promptOptimizerNodes()) syncPromptOptimizerButton(node);
}

async function loadPromptOptimizerSettings({ force = false } = {}) {
    if (promptOptimizerSettingsPromise && !force) return promptOptimizerSettingsPromise;
    if (promptOptimizerSettingsLoaded && !force) return promptOptimizerSettingsCache;
    promptOptimizerSettingsPromise = (async () => {
        const response = await api.fetchApi(PROMPT_OPTIMIZER_SETTINGS_ENDPOINT);
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data?.ok) throw new Error(data?.error || `HTTP ${response.status}`);
        promptOptimizerSettingsCache = normalizePromptOptimizerSettings(data.settings);
        promptOptimizerSettingsLoaded = true;
        syncPromptOptimizerNodes();
        return promptOptimizerSettingsCache;
    })().finally(() => {
        promptOptimizerSettingsPromise = null;
    });
    return promptOptimizerSettingsPromise;
}

async function savePromptOptimizerSettings(value) {
    const settings = normalizePromptOptimizerSettings(value);
    const response = await api.fetchApi(PROMPT_OPTIMIZER_SETTINGS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.ok) throw new Error(data?.error || `HTTP ${response.status}`);
    promptOptimizerSettingsCache = normalizePromptOptimizerSettings(data.settings || settings);
    promptOptimizerSettingsLoaded = true;
    syncPromptOptimizerNodes();
    return promptOptimizerSettingsCache;
}

function resetPromptOptimizerSettingsToggle(node) {
    const widget = getWidget(node, "prompt_optimizer_settings");
    if (!widget) return;
    widget.value = false;
    if (widget._state) widget._state.value = false;
    node.setDirtyCanvas?.(true, true);
}

function makePromptOptimizerSettingsRow(labelText, control) {
    const row = document.createElement("div");
    row.className = "h3-optimizer-settings-row";
    const label = document.createElement("span");
    label.className = "h3-optimizer-settings-label";
    label.textContent = labelText;
    control.setAttribute?.("aria-label", labelText);
    row.append(label, control);
    return row;
}

function makePromptOptimizerSettingsPair(leftLabel, leftControl, rightLabel, rightControl) {
    const pair = document.createElement("div");
    pair.className = "h3-optimizer-settings-pair";
    pair.append(
        makePromptOptimizerSettingsRow(leftLabel, leftControl),
        makePromptOptimizerSettingsRow(rightLabel, rightControl),
    );
    return pair;
}

function makePromptOptimizerSelect(initialValue, definitionName = "prompt_optimizer_api_format", initialDefinition = null) {
    const root = document.createElement("div");
    root.className = "h3-optimizer-settings-select-wrap";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "h3-optimizer-settings-control h3-optimizer-settings-select";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    const valueLabel = document.createElement("span");
    valueLabel.className = "h3-optimizer-settings-select-value";
    const chevron = document.createElement("span");
    chevron.className = "h3-optimizer-settings-select-chevron";
    const menu = document.createElement("div");
    menu.className = "h3-optimizer-settings-select-menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    let options = Object.entries(initialDefinition || OPTION_DEFS[definitionName] || {}).map(([value, label]) => ({ value, label }));
    trigger.value = options.some((item) => item.value === initialValue) ? initialValue : options[0]?.value || "openai";
    let activeIndex = Math.max(0, options.findIndex((item) => item.value === trigger.value));

    const close = () => {
        menu.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
        trigger.classList.remove("is-open");
    };
    const render = () => {
        const current = options.find((item) => item.value === trigger.value) || options[0];
        valueLabel.textContent = current?.label || "";
        for (const option of menu.querySelectorAll(".h3-optimizer-settings-select-option")) {
            const selected = option.dataset.value === trigger.value;
            option.classList.toggle("is-selected", selected);
            option.setAttribute("aria-selected", selected ? "true" : "false");
        }
    };
    const choose = (value) => {
        const nextIndex = options.findIndex((item) => item.value === value);
        if (nextIndex < 0) return;
        trigger.value = value;
        activeIndex = nextIndex;
        render();
        close();
        root.dispatchEvent(new Event("change"));
        trigger.focus();
    };
    const rebuildOptions = () => {
        menu.replaceChildren();
        options.forEach((item, index) => {
            const option = document.createElement("button");
            option.type = "button";
            option.className = "h3-optimizer-settings-select-option";
            option.dataset.value = item.value;
            option.setAttribute("role", "option");
            option.textContent = item.label;
            option.addEventListener("click", () => choose(item.value));
            option.addEventListener("pointerenter", () => { activeIndex = index; });
            menu.append(option);
        });
    };
    trigger.append(valueLabel, chevron);
    root.append(trigger, menu);
    trigger.addEventListener("click", () => {
        const opening = menu.hidden;
        if (opening) {
            menu.hidden = false;
            trigger.setAttribute("aria-expanded", "true");
            trigger.classList.add("is-open");
        } else close();
    });
    trigger.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            close();
            return;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (menu.hidden) {
                menu.hidden = false;
                trigger.setAttribute("aria-expanded", "true");
                trigger.classList.add("is-open");
            }
            activeIndex = (activeIndex + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
            choose(options[activeIndex].value);
        }
        if ((event.key === "Enter" || event.key === " ") && !menu.hidden) {
            event.preventDefault();
            choose(options[activeIndex].value);
        }
    });
    Object.defineProperty(root, "value", {
        configurable: true,
        get: () => trigger.value,
        set: (value) => {
            if (options.some((item) => item.value === value)) {
                trigger.value = value;
                activeIndex = options.findIndex((item) => item.value === value);
                render();
            }
        },
    });
    root.setOptions = (definition) => {
        options = Object.entries(definition || {}).map(([value, label]) => ({ value, label }));
        if (!options.some((item) => item.value === trigger.value)) trigger.value = options[0]?.value || "";
        activeIndex = Math.max(0, options.findIndex((item) => item.value === trigger.value));
        rebuildOptions();
        render();
    };
    root.focus = () => trigger.focus();
    root.__h3CloseMenu = close;
    rebuildOptions();
    render();
    return root;
}

function makePromptOptimizerSwitch(initialValue) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "h3-optimizer-settings-switch";
    toggle.role = "switch";
    toggle.checked = Boolean(initialValue);
    const track = document.createElement("span");
    track.className = "h3-optimizer-settings-switch-track";
    const thumb = document.createElement("span");
    thumb.className = "h3-optimizer-settings-switch-thumb";
    track.append(thumb);
    toggle.append(track);
    const render = () => {
        toggle.setAttribute("aria-checked", toggle.checked ? "true" : "false");
        toggle.classList.toggle("is-on", toggle.checked);
    };
    toggle.addEventListener("click", () => {
        toggle.checked = !toggle.checked;
        render();
    });
    render();
    return toggle;
}

async function openPromptOptimizerSettings(node) {
    const imageTask = isImageNode(node);
    if (promptOptimizerSettingsModal) {
        promptOptimizerSettingsModal.dialog?.querySelector?.("input, button")?.focus?.();
        return;
    }
    try {
        await loadPromptOptimizerSettings();
    } catch (error) {
        notifyPromptOptimizer(error?.message || TEXT.settingsLoadFailed);
    }

    const overlay = document.createElement("div");
    overlay.className = "h3-optimizer-settings-overlay";
    const dialog = document.createElement("section");
    dialog.className = "h3-optimizer-settings-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", TEXT.optimizerSettings);
    const header = document.createElement("div");
    header.className = "h3-optimizer-settings-header";
    const title = document.createElement("div");
    title.className = "h3-optimizer-settings-title";
    title.textContent = TEXT.optimizerSettings;
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "h3-optimizer-settings-close";
    closeButton.textContent = "\u00d7";
    closeButton.title = TEXT.settingsClose;
    closeButton.setAttribute("aria-label", TEXT.settingsClose);
    const headerActions = document.createElement("div");
    headerActions.className = "h3-optimizer-settings-header-actions";
    header.append(title, headerActions);

    const form = document.createElement("form");
    form.id = "h3-optimizer-settings-form";
    form.className = "h3-optimizer-settings-form";
    const apiFormat = makePromptOptimizerSelect(promptOptimizerSettingsCache.api_format);
    const promptLanguage = makePromptOptimizerSelect(
        promptOptimizerSettingsCache.language,
        "prompt_optimizer_language",
    );
    const selectedGuides = { ...(promptOptimizerSettingsCache.prompt_guide_by_language || {}) };
    const initialPromptLanguage = promptGuideLanguage(promptLanguage.value);
    const initialPromptGuide = canonicalPromptGuideForLanguage(
        selectedGuides[initialPromptLanguage]
            || getWidgetValue(node, "prompt_optimizer_scene_guide", "none"),
        initialPromptLanguage,
    );
    const promptGuide = makePromptOptimizerSelect(
        initialPromptGuide,
        "prompt_optimizer_language",
        promptGuideOptionsForLanguage(initialPromptLanguage),
    );
    let activePromptLanguage = initialPromptLanguage;
    const syncPromptGuideOptions = () => {
        selectedGuides[activePromptLanguage] = canonicalPromptGuideForLanguage(promptGuide.value, activePromptLanguage);
        activePromptLanguage = promptGuideLanguage(promptLanguage.value);
        promptGuide.setOptions(promptGuideOptionsForLanguage(activePromptLanguage));
        promptGuide.value = canonicalPromptGuideForLanguage(selectedGuides[activePromptLanguage] || "none", activePromptLanguage);
    };
    promptLanguage.addEventListener("change", syncPromptGuideOptions);
    const apiUrl = document.createElement("input");
    apiUrl.className = "h3-optimizer-settings-control";
    apiUrl.type = "text";
    apiUrl.autocomplete = "url";
    apiUrl.placeholder = "https://...";
    apiUrl.value = promptOptimizerSettingsCache.api_url;
    const apiKey = document.createElement("input");
    apiKey.className = "h3-optimizer-settings-control";
    apiKey.type = "password";
    apiKey.autocomplete = "off";
    apiKey.spellcheck = false;
    apiKey.value = promptOptimizerSettingsCache.api_key;
    const model = document.createElement("input");
    model.className = "h3-optimizer-settings-control";
    model.type = "text";
    model.autocomplete = "off";
    model.value = promptOptimizerSettingsCache.model;
    const readMediaLabel = document.createElement("div");
    readMediaLabel.className = "h3-optimizer-settings-check";
    const readMedia = makePromptOptimizerSwitch(promptOptimizerSettingsCache.read_media);
    readMedia.setAttribute("aria-label", TEXT.readMedia);
    const readMediaText = document.createElement("span");
    readMediaText.textContent = TEXT.readMedia;
    readMediaLabel.append(readMediaText, readMedia);
    const optimizeOnRunLabel = document.createElement("div");
    optimizeOnRunLabel.className = "h3-optimizer-settings-check";
    const optimizeOnRun = makePromptOptimizerSwitch(promptOptimizerSettingsCache.optimize_on_run);
    optimizeOnRun.setAttribute("aria-label", TEXT.optimizeOnRun);
    const optimizeOnRunText = document.createElement("span");
    optimizeOnRunText.textContent = TEXT.optimizeOnRun;
    optimizeOnRunLabel.append(optimizeOnRunText, optimizeOnRun);
    const ollamaUnloadLabel = document.createElement("div");
    ollamaUnloadLabel.className = "h3-optimizer-settings-check";
    const ollamaUnload = makePromptOptimizerSwitch(promptOptimizerSettingsCache.unload_ollama_after_optimize);
    ollamaUnload.setAttribute("aria-label", TEXT.unloadOllamaAfterOptimize);
    const ollamaUnloadText = document.createElement("span");
    ollamaUnloadText.textContent = TEXT.unloadOllamaAfterOptimize;
    ollamaUnloadLabel.append(ollamaUnloadText, ollamaUnload);
    const syncOllamaUnloadVisibility = () => {
        ollamaUnloadLabel.hidden = apiFormat.value !== "ollama";
    };
    apiFormat.addEventListener("change", syncOllamaUnloadVisibility);
    syncOllamaUnloadVisibility();
    form.append(
        ...(imageTask ? [] : [makePromptOptimizerSettingsPair(TEXT.promptLanguage, promptLanguage, TEXT.promptGuide, promptGuide)]),
        makePromptOptimizerSettingsRow(TEXT.apiFormat, apiFormat),
        makePromptOptimizerSettingsRow(TEXT.apiUrl, apiUrl),
        makePromptOptimizerSettingsRow(TEXT.apiKey, apiKey),
        makePromptOptimizerSettingsRow(TEXT.apiModel, model),
        readMediaLabel,
        optimizeOnRunLabel,
        ollamaUnloadLabel,
    );

    const error = document.createElement("div");
    error.className = "h3-optimizer-settings-error";
    error.hidden = true;
    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "h3-optimizer-settings-button is-header";
    saveButton.setAttribute("form", form.id);
    saveButton.textContent = TEXT.settingsSave;
    headerActions.append(saveButton, closeButton);
    dialog.append(header, form, error);
    overlay.append(dialog);
    document.body.append(overlay);

    const close = () => {
        document.removeEventListener("keydown", onKeyDown, true);
        overlay.remove();
        promptOptimizerSettingsModal = null;
        resetPromptOptimizerSettingsToggle(node);
    };
    const onKeyDown = (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            close();
        }
    };
    promptOptimizerSettingsModal = { dialog, close };
    document.addEventListener("keydown", onKeyDown, true);
    overlay.addEventListener("pointerdown", (event) => {
        if (!apiFormat.contains?.(event.target)) apiFormat.__h3CloseMenu?.();
        if (event.target === overlay) close();
    });
    closeButton.addEventListener("click", close);
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (saveButton.disabled) return;
        saveButton.disabled = true;
        error.hidden = true;
        try {
            const selectedLanguage = promptGuideLanguage(promptLanguage.value);
            if (!imageTask) selectedGuides[selectedLanguage] = canonicalPromptGuideForLanguage(promptGuide.value, selectedLanguage);
            await savePromptOptimizerSettings({
                api_format: apiFormat.value,
                api_url: apiUrl.value,
                api_key: apiKey.value,
                model: model.value,
                language: imageTask ? promptOptimizerSettingsCache.language : promptLanguage.value,
                prompt_guide_by_language: imageTask ? promptOptimizerSettingsCache.prompt_guide_by_language : selectedGuides,
                read_media: readMedia.checked,
                optimize_on_run: optimizeOnRun.checked,
                unload_ollama_after_optimize: ollamaUnload.checked,
            });
            notifyPromptOptimizer(TEXT.settingsSaved, "success");
            close();
        } catch (saveError) {
            error.textContent = String(saveError?.message || saveError || TEXT.optimizerFailed);
            error.hidden = false;
            saveButton.disabled = false;
        }
    });
    apiFormat.focus();
}

function promptOptimizerState(node) {
    return {
        ...promptOptimizerSettingsCache,
        scene_guide: promptOptimizerGuideForNode(node),
    };
}

function promptOptimizerApiKeyRequired(apiFormat) {
    return String(apiFormat || "openai").trim().toLowerCase() === "gemini";
}

function promptOptimizerConfigured(state) {
    return Boolean(
        state?.api_url?.trim()
        && state?.model?.trim()
        && (state?.api_key?.trim() || !promptOptimizerApiKeyRequired(state?.api_format))
    );
}

function splitContextPromptSegments(value) {
    const normalized = String(value || "")
        .replace(/\r\n?/g, "\n")
        .replace(/[\u2028\u2029]/g, "\n")
        .replace(/[\ufeff\u200b\u200c\u200d\u2060]/g, "");
    return normalized
        .split(/^\s*\\?\s*-{3,}\s*\\?\s*$/m)
        .map((part) => part.trim())
        .filter(Boolean);
}

function contextSegmentDurations(node, count, override = null) {
    if (Array.isArray(override) && override.length === count && override.every((value) => Number.isFinite(Number(value)) && Number(value) > 0)) {
        return override.map((value) => Number(value));
    }
    const raw = String(getWidgetValue(node, "segment_seconds", "") || "")
        .replace(/\uff0c/g, ",");
    const values = raw.split(",")
        .map((item) => Number.parseFloat(item.trim()))
        .filter((item) => Number.isFinite(item) && item > 0);
    if (values.length === count) return values;
    const fallback = Number(getWidgetValue(node, "seconds", 5)) || 5;
    return Array.from({ length: count }, () => fallback);
}

function selectedVideoSegmentDurationPlan(node, totalSeconds) {
    const mode = canonicalOption(
        "selected_video_segment_mode",
        getWidgetValue(node, "segment_mode", SELECTED_VIDEO_SEGMENT_WHOLE),
    );
    if (mode === SELECTED_VIDEO_SEGMENT_WHOLE) return null;
    const raw = String(getWidgetValue(node, "segment_cuts", "") || "").replace(/\uff0c/g, ",");
    const tokens = raw.split(",").map((item) => item.trim()).filter(Boolean);
    const entries = tokens.map((item) => Number.parseFloat(item));
    const total = Number(totalSeconds);
    if (!Number.isFinite(total) || total <= 0 || !entries.length || entries.some((item) => !Number.isFinite(item))) return null;
    const cuts = mode === SELECTED_VIDEO_SEGMENT_FRAME_CUTS
        ? entries.map((value) => value / 24)
        : entries;
    if (cuts.some((value) => value <= 0 || value >= total)) return null;
    for (let index = 1; index < cuts.length; index += 1) {
        if (cuts[index] <= cuts[index - 1]) return null;
    }
    const boundaries = [0, ...cuts, total];
    const durations = boundaries.slice(1).map((end, index) => end - boundaries[index]);
    if (durations.some((value) => value < 0.2)) return null;
    return {
        totalSeconds: total,
        segmentCount: durations.length,
        durations,
        segmentSeconds: durations.map((value) => value.toFixed(6)).join(","),
    };
}

async function requestPromptOptimization(payload, signal) {
    const response = await api.fetchApi("/minimax_h3_easy/prompt_optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The backend owns optimizer timeouts; ComfyUI's 60s default is too short.
        timeoutMs: null,
        signal,
        body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.ok) throw new Error(data?.error || `HTTP ${response.status}`);
    return data;
}

async function optimizeContextSegmentsIndividually({ node, sourcePrompt, commonPayload, concurrency, durationsOverride, signal, requestId }) {
    const segments = splitContextPromptSegments(sourcePrompt);
    if (segments.length < 2) return null;
    const durations = contextSegmentDurations(node, segments.length, durationsOverride);
    const results = Array.from({ length: segments.length }, () => "");
    let nextIndex = 0;
    let completed = 0;
    const workerCount = Math.max(1, Math.min(20, Number(concurrency) || 3, segments.length));
    setPromptOptimizerStatus(node, "loading", { completed: 0, total: segments.length });

    const worker = async () => {
        while (true) {
            if (signal.aborted || node.__h3OptimizerRequestId !== requestId) return;
            const index = nextIndex++;
            if (index >= segments.length) return;
            const data = await requestPromptOptimization({
                ...commonPayload,
                prompt: segments[index],
                seconds: durations[index],
                segment_index: index,
                segment_count: segments.length,
                previous_prompts: segments.slice(0, index),
                optimizer_mode: "per_segment",
            }, signal);
            results[index] = String(data.prompt || "").trim();
            completed += 1;
            setPromptOptimizerStatus(node, "loading", { completed, total: segments.length });
        }
    };
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    if (results.some((part) => !part)) throw new Error("One or more context segments returned an empty result");
    return results.join("\n\n---\n\n");
}

function notifyPromptOptimizer(message, severity = "error", summary = null) {
    const detail = String(message || "");
    const toast = app.extensionManager?.toast;
    if (toast?.add) {
        toast.add({ severity, summary: summary || (severity === "error" ? TEXT.optimizerFailed : TEXT.optimizerSettings), detail, life: 6000 });
        return;
    }
    globalThis.alert?.(detail);
}

function syncPromptExternalConnectionState(node) {
    const connected = promptInputIsConnected(node);
    node.__h3PromptExternalConnected = connected;
    const editor = node?.__h3Editor;
    const wrap = node?.__h3EditorWrap;
    if (editor) {
        editor.contentEditable = connected ? "false" : "true";
        editor.setAttribute("aria-readonly", connected ? "true" : "false");
        editor.title = connected ? TEXT.promptExternalConnected : "";
        editor.classList.toggle("is-external", connected);
        editor.tabIndex = connected ? -1 : 0;
        if (connected) {
            closeMentionMenu(node);
            if (document.activeElement === editor) editor.blur();
        }
    }
    wrap?.classList?.toggle("is-external", connected);
    syncPromptOptimizerButton(node);
}

function clearPromptOptimizerStatusTimers(node) {
    if (!node) return;
    if (node.__h3OptimizerStatusTimer) clearInterval(node.__h3OptimizerStatusTimer);
    if (node.__h3OptimizerStatusHideTimer) clearTimeout(node.__h3OptimizerStatusHideTimer);
    node.__h3OptimizerStatusTimer = null;
    node.__h3OptimizerStatusHideTimer = null;
}

function cancelPromptOptimization(node) {
    if (!node?.__h3OptimizerPending) return;
    node.__h3OptimizerRequestId = null;
    node.__h3OptimizerAbortController?.abort?.();
    node.__h3OptimizerAbortController = null;
    node.__h3OptimizerPending = false;
    setPromptOptimizerStatus(node, "idle");
    syncPromptOptimizerButton(node);
}

function setPromptOptimizerStatus(node, state = "idle", progress = null) {
    if (!node) return;
    clearPromptOptimizerStatusTimers(node);
    node.__h3OptimizerStatus = state;
    if (state !== "loading" || progress == null) node.__h3OptimizerProgress = null;
    const status = node.__h3PromptOptimizerStatus;
    const label = node.__h3PromptOptimizerStatusText;
    if (!status || !label) return;
    const loading = state === "loading";
    status.hidden = !loading;
    status.className = `h3-prompt-editor-status${loading ? " is-loading" : ""}`;
    if (!loading) {
        label.textContent = "";
        return;
    }
    const startedAt = Number(node.__h3OptimizerStartedAt) || (globalThis.performance?.now?.() || Date.now());
    node.__h3OptimizerStartedAt = startedAt;
    if (progress && Number.isFinite(Number(progress.total))) {
        node.__h3OptimizerProgress = {
            completed: Math.max(0, Math.min(Number(progress.total), Number(progress.completed) || 0)),
            total: Math.max(1, Number(progress.total)),
        };
    }
    const update = () => {
        const elapsed = Math.max(0, Math.floor(((globalThis.performance?.now?.() || Date.now()) - startedAt) / 1000));
        const current = node.__h3OptimizerProgress;
        const progressText = current ? ` ${current.completed}/${current.total}` : "";
        label.textContent = elapsed > 1
            ? `${TEXT.optimizerRunning}${progressText} \u00b7 ${elapsed}s`
            : `${TEXT.optimizerRunning}${progressText}...`;
    };
    update();
    node.__h3OptimizerStatusTimer = setInterval(update, 1000);
}

function syncPromptOptimizerButton(node) {
    const button = node?.__h3PromptOptimizeButton;
    if (!button) return;
    const state = promptOptimizerState(node);
    const configured = promptOptimizerConfigured(state);
    const external = promptInputIsConnected(node);
    const pending = Boolean(node.__h3OptimizerPending);
    const locked = external || pending;
    button.title = external ? TEXT.promptExternalConnected : TEXT.optimizePrompt;
    button.setAttribute("aria-label", button.title);
    button.classList.toggle("is-configured", configured);
    button.classList.toggle("is-loading", pending);
    button.classList.toggle("is-external", external);
    button.setAttribute("aria-disabled", external ? "true" : "false");
    button.disabled = pending || external;
    const editor = node?.__h3Editor;
    const wrap = node?.__h3EditorWrap;
    if (editor) {
        editor.contentEditable = locked ? "false" : "true";
        editor.setAttribute("aria-readonly", locked ? "true" : "false");
        editor.setAttribute("aria-busy", pending ? "true" : "false");
        editor.tabIndex = locked ? -1 : 0;
        editor.title = external ? TEXT.promptExternalConnected : pending ? TEXT.optimizerRunning : "";
        editor.classList.toggle("is-loading", pending);
    }
    wrap?.classList?.toggle("is-loading", pending);
    if (pending) closeMentionMenu(node);
}

function sourceAssetDescriptor(node, mediaType) {
    if (!node) return null;
    const preferred = {
        image: ["image", "filename", "file"],
        video: ["video", "file", "filename", "video_file", "videofile"],
        audio: ["audio", "file", "filename", "audio_file", "audiofile"],
    }[mediaType] || ["file", "filename"];
    const preferredSet = new Set(preferred);
    const widgets = Array.isArray(node.widgets) ? node.widgets : [];
    const ordered = [...widgets.filter((widget) => preferredSet.has(String(widget?.name || "").toLowerCase())), ...widgets];
    for (const widget of ordered) {
        const value = widget?.value;
        const filename = typeof value === "object" ? String(value?.filename || value?.name || "") : String(value || "");
        if (!filename || /^data:|^blob:|^https?:/i.test(filename)) continue;
        // filename_prefix 是保存前缀，不是可读的输入文件。
        if (String(widget?.name || "").toLowerCase().includes("prefix")) continue;
        if (!preferredSet.has(String(widget?.name || "").toLowerCase()) && !/\.(png|jpe?g|webp|gif|bmp|mp4|webm|mov|mkv|avi|m4v|mp3|wav|flac|ogg|m4a|aac)$/i.test(filename)) continue;
        return {
            filename,
            subfolder: typeof value === "object" ? String(value?.subfolder || "") : "",
            storage: typeof value === "object" ? String(value?.type || "input") : "input",
        };
    }
    return null;
}

function isPreviewOutputNode(node) {
    if (!node) return false;
    if (node.constructor?.nodeData?.output_node === true) return true;
    if (node.isOutputNode === true) return true;
    // 少数自定义输出节点没有暴露 nodeData，用类名兜底。
    return PREVIEW_OUTPUT_CLASSES.has(String(node.comfyClass || node.type || ""));
}

// 只有「会落盘一份媒体」的预览/保存节点能当证据来源。
// 不能用 output_node === true 代替：H3 主节点本身也是输出节点（要回传 UI），
// 一旦把它当候选，局部执行的目标就变成了生成节点，整条链路会照跑。
function isMediaSinkNode(node) {
    if (!node) return false;
    const cls = String(node.comfyClass || node.type || "");
    if (PREVIEW_OUTPUT_CLASSES.has(cls)) return true;
    return /^(Preview|Save)/i.test(cls) && isPreviewOutputNode(node);
}

// 读取媒体关掉时，优化器根本不会发媒体，「取预览产物」这套就没有意义：
// 既不该为本就用不上的图去排一次队，也不该让资源列表里冒出伪文件名。
function previewEvidenceEnabled() {
    return promptOptimizerSettingsCache?.read_media === true;
}

function previewOutputImages(node) {
    // app.nodeOutputs 是权威来源；写入失败或前端版本不暴露该字段时，
    // 用本节点缓存兜住刚跑出来的那一份。刚跑出来的结果在一分钟内优先，
    // 之后回落到 app.nodeOutputs，让用户手动重跑的结果生效。
    const live = app.nodeOutputs?.[String(node?.id)];
    const cached = node?.__h3PreviewOutput;
    const cachedAt = Number(node?.__h3PreviewAt) || 0;
    const preferCached = Boolean(cached) && cachedAt > 0 && Date.now() - cachedAt < 60000;
    const entry = preferCached ? cached : (Array.isArray(live?.images) ? live : cached);
    const images = Array.isArray(entry?.images) ? entry.images : [];
    return images.filter((image) => image
        && String(image.filename || "")
        && ["temp", "output"].includes(String(image.type || "temp")));
}

function pickPreviewImage(node, mediaType) {
    const pattern = PREVIEW_MEDIA_EXTENSIONS[mediaType];
    if (!pattern) return null;
    for (const image of previewOutputImages(node)) {
        if (pattern.test(String(image.filename))) return image;
    }
    return null;
}

// 只看一层下游：预览节点必须直接挂在参考输入的那个输出口上，
// 中间再串处理就不能代表参考输入的真实内容。
function previewCandidatesFor(source, sourceSlot) {
    if (!source) return [];
    const graph = source.graph || app.graph;
    const slot = Number(sourceSlot) || 0;
    const output = Array.isArray(source.outputs) ? source.outputs[slot] : null;
    const linkIds = Array.isArray(output?.links) ? output.links : [];
    const result = [];
    const seen = new Set();
    for (const linkId of linkIds) {
        const link = getNativeGraphLink(graph, linkId);
        const targetId = link?.target_id ?? link?.targetId;
        if (targetId == null) continue;
        const target = graph?.getNodeById?.(Number(targetId));
        if (!target || seen.has(target.id)) continue;
        if (!isMediaSinkNode(target)) continue;
        seen.add(target.id);
        result.push(target);
    }
    return result;
}

// 预览/保存节点自带 IMAGE 输出且是直通（SaveImage 家族），所以它既可能挂在
// 参考输入的上游（串联预览），也可能挂在源节点的下游（旁挂预览），两头都要认。
function previewOutputTargets(source, sourceSlot) {
    const targets = [];
    if (isMediaSinkNode(source)) targets.push(source);
    for (const target of previewCandidatesFor(source, sourceSlot)) {
        if (!targets.includes(target)) targets.push(target);
    }
    return targets;
}

function previewOutputAsset(source, sourceSlot, mediaType) {
    for (const target of previewOutputTargets(source, sourceSlot)) {
        const image = pickPreviewImage(target, mediaType);
        if (!image) continue;
        return {
            node: target,
            asset: {
                filename: String(image.filename),
                subfolder: String(image.subfolder || ""),
                storage: String(image.type || "temp"),
            },
        };
    }
    return null;
}

function previewUpstreamCount(node) {
    const graph = node?.graph || app.graph;
    const seen = new Set();
    const queue = [node];
    while (queue.length && seen.size <= PREVIEW_CAPTURE_MAX_UPSTREAM) {
        const current = queue.shift();
        if (!current || seen.has(current.id)) continue;
        seen.add(current.id);
        for (const input of Array.isArray(current.inputs) ? current.inputs : []) {
            const link = getNativeGraphLink(graph, input?.link);
            const originId = link?.origin_id ?? link?.originId;
            if (originId == null) continue;
            const origin = graph?.getNodeById?.(Number(originId));
            if (origin && !seen.has(origin.id)) queue.push(origin);
        }
    }
    return seen.size;
}

// 参数指纹只用来判断“这张预览图是不是当前参数跑出来的”。
// 大文本/内部载荷不参与，避免 prompt 编辑把签名打乱。
function previewUpstreamFingerprint(node) {
    const graph = node?.graph || app.graph;
    const seen = new Set();
    const queue = [node];
    const parts = [];
    while (queue.length && parts.length < PREVIEW_CAPTURE_MAX_UPSTREAM) {
        const current = queue.shift();
        if (!current || seen.has(current.id)) continue;
        seen.add(current.id);
        const widgets = (Array.isArray(current.widgets) ? current.widgets : [])
            .filter((widget) => !PREVIEW_FINGERPRINT_SKIP.has(String(widget?.name || "")))
            .map((widget) => {
                const value = widget?.value;
                const text = value && typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
                return `${widget?.name}=${text.slice(0, 96)}`;
            })
            .join("|");
        parts.push(`${current.id}:${current.comfyClass || current.type || ""}:${widgets}`);
        for (const input of Array.isArray(current.inputs) ? current.inputs : []) {
            const link = getNativeGraphLink(graph, input?.link);
            const originId = link?.origin_id ?? link?.originId;
            if (originId == null) continue;
            const origin = graph?.getNodeById?.(Number(originId));
            if (origin && !seen.has(origin.id)) queue.push(origin);
        }
    }
    return parts.sort().join(";");
}

function mergePreviewOutputs(outputs, previewNodes) {
    if (!outputs) return false;
    let merged = false;
    for (const target of previewNodes) {
        const entry = outputs[String(target.id)];
        if (!entry) continue;
        // 前端把 nodeOutputs 做成只读 store 的版本里，直接赋值会被忽略，
        // 所以额外在节点上留一份，读取时作为兜底。
        target.__h3PreviewOutput = entry;
        target.__h3PreviewAt = Date.now();
        app.nodeOutputs ||= {};
        app.nodeOutputs[String(target.id)] = entry;
        merged = true;
    }
    return merged;
}

// 序列化后的连线是 [nodeId, slot]，list 输入是它的嵌套数组。
// 只有第一段能对上 prompt 里的节点键才算连线，免得把 [512, 0] 这类
// 数值控件当成依赖。
function gatherPromptRefs(value, prompt, out) {
    if (!Array.isArray(value)) return;
    if (value.length === 2) {
        const head = value[0];
        if ((typeof head === "string" || typeof head === "number")
            && typeof value[1] === "number"
            && prompt[String(head)]) {
            out.push(String(head));
            return;
        }
    }
    for (const item of value) gatherPromptRefs(item, prompt, out);
}

// partial_execution_targets 只决定「哪些输出节点算数」，校验和执行仍要走
// 整张 prompt；某些版本/自定义节点组合下下游依然会被带起来。这里直接按
// 连线闭包裁出「预览节点 + 它的上游」，提交的就是真正要跑的那一小块。
function previewPromptSubset(prompt, targetIds) {
    if (!prompt) return null;
    const keep = new Set();
    const stack = targetIds.map(String);
    while (stack.length) {
        const id = stack.pop();
        if (keep.has(id) || !prompt[id]) continue;
        keep.add(id);
        const inputs = prompt[id]?.inputs;
        if (!inputs || typeof inputs !== "object") continue;
        const refs = [];
        for (const value of Object.values(inputs)) gatherPromptRefs(value, prompt, refs);
        for (const ref of refs) {
            if (!keep.has(ref)) stack.push(ref);
        }
    }
    if (!keep.size) return null;
    const subset = {};
    for (const id of keep) subset[id] = prompt[id];
    return subset;
}

// 只跑到预览节点：ComfyUI 的部分执行要求 target 是输出节点，
// 所以这里直接拿预览节点当出口，下游的模型/采样不会启动。
async function capturePreviewOutputs(node, previewNodes) {
    if (!previewNodes.length) return false;
    if (node.__h3PreviewCapture) return node.__h3PreviewCapture;
    const task = (async () => {
        // 图里还有报错节点时，整图校验一定会打回，别白排一次队。
        if ((app.graph?._nodes || []).some((item) => item?.has_errors)) return false;
        let output = null;
        try {
            const serialized = await app.graphToPrompt?.();
            output = serialized?.output || null;
        } catch {
            return false;
        }
        if (!output) return false;
        const targets = previewNodes.map((target) => String(target.id)).filter((id) => output[id]);
        if (!targets.length) return false;
        // 只提交「预览节点 + 上游」这一块，整图里的生成节点根本不进去。
        const subset = previewPromptSubset(output, targets);
        if (!subset) return false;
        let promptId = "";
        try {
            // 直接打 /prompt，不走 api.queuePrompt：后者会重跑本插件
            // 已经 patch 过的 graphToPrompt。
            const response = await api.fetchApi("/prompt", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    prompt: subset,
                    partial_execution_targets: targets,
                    ...(api.clientId ? { client_id: api.clientId } : {}),
                }),
            });
            const data = await response.json();
            if (!response.ok || !data?.prompt_id) {
                // 校验失败（缺节点、必填未连等）时安静降级，不打断优化。
                console.warn(
                    "[MiniMax H3] preview capture skipped:",
                    data?.error?.message || data?.error || response.status,
                );
                return false;
            }
            promptId = String(data.prompt_id);
        } catch {
            return false;
        }
        const deadline = Date.now() + PREVIEW_CAPTURE_TIMEOUT_MS;
        while (Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, PREVIEW_CAPTURE_POLL_MS));
            try {
                const response = await api.fetchApi(`/history/${promptId}`);
                if (!response.ok) continue;
                const history = await response.json();
                const entry = history?.[promptId];
                if (!entry) continue;
                if (entry.status?.status_str === "error") return false;
                if (entry.status?.completed !== true) continue;
                return mergePreviewOutputs(entry.outputs, previewNodes);
            } catch {
                // 轮询抖动继续等，超时后按无图处理。
            }
        }
        return false;
    })();
    node.__h3PreviewCapture = task;
    try {
        return await task;
    } finally {
        node.__h3PreviewCapture = null;
    }
}

// 手动优化前调用：只处理“没有文件名、但有预览出口”的参考输入。
async function ensurePreviewAssets(node) {
    if (!previewEvidenceEnabled()) return false;
    const pending = [];
    for (const link of normalizeLinks(node)) {
        const mediaType = String(link.media_type || "image").toLowerCase();
        if (!PREVIEW_MEDIA_EXTENSIONS[mediaType]) continue;
        const source = app.graph?.getNodeById?.(Number(link.source_id));
        if (!source) continue;
        if (sourceAssetDescriptor(source, mediaType)) continue;
        const candidates = previewOutputTargets(source, Number(link.source_slot) || 0)
            .filter((target) => {
                const images = previewOutputImages(target);
                // 从没跑过时没有产物，不能因为“现在没有”就放弃；有产物则要求类型对得上。
                return images.length === 0 || Boolean(pickPreviewImage(target, mediaType));
            });
        if (!candidates.length) continue;
        if (previewUpstreamCount(source) > PREVIEW_CAPTURE_MAX_UPSTREAM) continue;
        const fingerprint = previewUpstreamFingerprint(source);
        if (candidates.some((target) => target.__h3PreviewSignature === fingerprint)) continue;
        pending.push({ candidates, fingerprint });
    }
    if (!pending.length) return false;
    const previewNodes = [];
    for (const item of pending) {
        for (const target of item.candidates) {
            if (!previewNodes.includes(target)) previewNodes.push(target);
        }
    }
    const captured = await capturePreviewOutputs(node, previewNodes);
    if (!captured) return false;
    for (const item of pending) {
        for (const target of item.candidates) target.__h3PreviewSignature = item.fingerprint;
    }
    return true;
}

function promptOptimizerResources(node) {
    const native = getNativeMediaBridgeLink(node);
    const loader = native ? app.graph?.getNodeById?.(Number(native.source_id)) : null;
    if (loader && isMediaLoader(loader)) {
        return mediaLoaderMentionOptions(loader, node).map((option) => ({
            type: option.type,
            tag: option.tag,
            name: option.filename || option.fullLabel,
            // Wired media has no input-file identity. Reuse whatever the source
            // node or its preview already wrote instead of fabricating an
            // input-directory entry that does not exist.
            asset: option.asset
                ? { filename: option.asset.filename, subfolder: String(option.asset.subfolder || ""), storage: String(option.asset.storage || "input") }
                : { filename: option.filename, subfolder: "", storage: "input" },
        }));
    }
    const counts = { image: 0, video: 0, audio: 0 };
    return normalizeLinks(node).map((link) => {
        const type = String(link.media_type || "image").toLowerCase();
        counts[type] = (counts[type] || 0) + 1;
        const ordinal = counts[type];
        const source = app.graph?.getNodeById?.(Number(link.source_id));
        // 直连节点没有文件名（中间夹了处理节点）时，退回下游预览节点落盘的那张图。
        const direct = sourceAssetDescriptor(source, type);
        const preview = direct || !previewEvidenceEnabled()
            ? null
            : previewOutputAsset(source, Number(link.source_slot) || 0, type);
        return {
            type,
            tag: promptMentionTag(type, ordinal),
            name: sourceFilename(source, type) || preview?.asset?.filename || sourceLabel(source),
            asset: direct || preview?.asset || null,
        };
    });
}

function clearAutomaticPromptMarker(node) {
    if (!node?.properties || !Object.prototype.hasOwnProperty.call(node.properties, PROMPT_AUTO_MARKER_PROP)) return false;
    delete node.properties[PROMPT_AUTO_MARKER_PROP];
    return true;
}

function promptSlotById(node, slotId) {
    return (promptSlots(node) || []).find((slot) => Number(slot?.id) === Number(slotId)) || null;
}

function slotOriginalText(node, slotId) {
    const slot = slotId == null ? activeSlot(node) : promptSlotById(node, slotId);
    if (!slot) return "";
    const doc = slot.original;
    if (doc && (String(doc.text || "").trim() || (Array.isArray(doc.parts) && doc.parts.length))) {
        return Array.isArray(doc.parts) ? promptDocTextFromParts(doc.parts) : String(doc.text || "");
    }
    // Only the active slot may legitimately fall back to the prompt widget:
    // switching slots re-renders the editor from that slot's stored document.
    if (Number(slot.id) === Number(activeSlotId(node))) {
        return String(getWidget(node, "prompt")?.value || "");
    }
    return "";
}

function activeSlotOriginalText(node) {
    return slotOriginalText(node, activeSlotId(node));
}

function notifyOptimizerSlotWrite(node, slot) {
    if (!slot) return;
    notifyPromptOptimizer(`${TEXT.optimizerWrittenToSlot}${slotDisplayName(node, slot)}`, "success", TEXT.optimizerDone);
}

function applyOptimizedPrompt(node, value, { notifyGraphChange = true, slotId = null } = {}) {
    const text = String(value || "").replace(/^```(?:text)?\s*/i, "").replace(/\s*```$/, "").trim();
    const doc = { version: 1, text, parts: promptPartsFromText(node, text) };
    node.properties ||= {};
    const targetId = slotId == null ? activeSlotId(node) : Number(slotId);
    const slot = promptSlotById(node, targetId);
    // A result routed to an explicitly named slot is discarded if that slot is
    // gone; never spill it into whichever slot happens to be active now.
    if (!slot) return false;
    // Mirror the upstream contract: a fresh optimization invalidates the
    // remembered automatic marker; callers that just produced one set it again.
    clearAutomaticPromptMarker(node);
    if (targetId !== activeSlotId(node)) {
        // Background write: keep the visible editor, undo history and source
        // toggle of the currently active slot untouched.
        setSlotDoc(slot, PROMPT_SOURCE_OPTIMIZED, doc);
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
        if (notifyGraphChange) app.graph?.change?.();
        return true;
    }
    const widget = getWidget(node, "prompt");
    setSlotDoc(slot, PROMPT_SOURCE_OPTIMIZED, doc);
    setPromptSourceMode(node, PROMPT_SOURCE_OPTIMIZED);
    if (widget) {
        widget.value = doc.text;
        if (widget._state) widget._state.value = doc.text;
    }
    node.__h3RawPromptNeedsSync = false;
    syncPromptWidgetFallback(node);
    renderEditorFromNode(node, true);
    syncPromptFromEditor(node, false);
    resetPromptHistory(node);
    pushPromptHistory(node);
    syncPromptSourceButton(node);
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    if (notifyGraphChange) app.graph?.change?.();
    return true;
}

function promptOptimizerUiValue(message, name) {
    const output = message?.output && typeof message.output === "object" ? message.output : message;
    const value = output?.[name];
    return Array.isArray(value) ? value[0] : value;
}

function applyRuntimePromptOptimization(node, message) {
    if (!node || promptInputIsConnected(node)) return;
    const prompt = String(promptOptimizerUiValue(message, "auto_optimized_prompt") || "").trim();
    const markerValue = promptOptimizerUiValue(message, "auto_optimization_marker");
    if (!prompt || markerValue == null) return;

    let marker;
    try {
        marker = typeof markerValue === "string" ? JSON.parse(markerValue) : markerValue;
    } catch {
        return;
    }
    if (!marker || typeof marker !== "object") return;

    // Route the runtime result back to the slot whose prompt was submitted;
    // a missing record falls back to the active slot for older callers.
    // Keep the recorded slot until the next submission so a repeated
    // onExecuted for the same run stays idempotent instead of falling back
    // to whichever slot is active now.
    const submittedId = node.__h3SubmittedSlotId == null ? null : Number(node.__h3SubmittedSlotId);
    let targetSlot = null;
    if (submittedId != null) {
        targetSlot = promptSlotById(node, submittedId);
        if (!targetSlot) return;
    } else {
        targetSlot = activeSlot(node);
    }
    if (!targetSlot) return;
    const activeTarget = Number(targetSlot.id) === Number(activeSlotId(node));
    // Background writes leave the active source mode alone, so the duplicate
    // check for a non-active target compares against its optimized doc.
    const currentPrompt = activeTarget ? promptTextForOptimizer(node) : promptTextForDoc(node, targetSlot.optimized);
    const currentMarker = node.properties?.[PROMPT_AUTO_MARKER_PROP];
    if (currentPrompt === prompt && JSON.stringify(currentMarker || {}) === JSON.stringify(marker)) return;

    if (activeTarget) {
        if (node.__h3Editor) syncPromptFromEditor(node, false);
        pushPromptHistory(node);
    }
    const written = applyOptimizedPrompt(node, prompt, { notifyGraphChange: false, slotId: targetSlot.id });
    if (!written) return;
    node.properties ||= {};
    node.properties[PROMPT_AUTO_MARKER_PROP] = marker;
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    if (!activeTarget) notifyOptimizerSlotWrite(node, targetSlot);
}

async function optimizePromptFromEditor(node) {
    if (!node || node.__h3OptimizerPending || promptInputIsConnected(node)) return;
    syncPromptFromEditor(node, false);
    pushPromptHistory(node);
    // Snapshot the originating slot and its original text before any await:
    // switching or reordering slots while the request is in flight must not
    // change where the result lands. The pending lock is also armed here so a
    // second click while settings load cannot start a duplicate request.
    const targetSlotId = activeSlotId(node);
    const sourcePrompt = slotOriginalText(node, targetSlotId);
    const requestId = Symbol("h3-prompt-optimizer");
    const abortController = new AbortController();
    node.__h3OptimizerRequestId = requestId;
    node.__h3OptimizerAbortController = abortController;
    node.__h3OptimizerPending = true;
    node.__h3OptimizerStartedAt = globalThis.performance?.now?.() || Date.now();
    setPromptOptimizerStatus(node, "loading");
    syncPromptOptimizerButton(node);
    try {
        try {
            await loadPromptOptimizerSettings();
        } catch (error) {
            if (node.__h3OptimizerRequestId !== requestId) return;
            setPromptOptimizerStatus(node, "error");
            notifyPromptOptimizer(error?.message || TEXT.settingsLoadFailed, "error");
            return;
        }
        if (node.__h3OptimizerRequestId !== requestId) return;
        const state = promptOptimizerState(node);
        if (!promptOptimizerConfigured(state)) {
            setPromptOptimizerStatus(node, "idle");
            notifyPromptOptimizer(TEXT.optimizerMissing);
            return;
        }
        if (!sourcePrompt.trim()) {
            setPromptOptimizerStatus(node, "idle");
            return;
        }
        let resources = promptOptimizerResources(node);
        const mediaCounts = { image: 0, video: 0, audio: 0 };
        resources.forEach((item) => { mediaCounts[item.type] = (mediaCounts[item.type] || 0) + 1; });
        const requestMode = canonicalOption("mode", getWidgetValue(node, "mode", MODE_IMAGE));
        const selectedVideoSegmented = isSelectedVideoContextSegmented(node);
        const segmentMode = requestMode === MODE_SEGMENTS || selectedVideoSegmented;
        let selectedVideoPlan = null;
        // 参考输入接在处理节点后面时，先让链上的预览节点产出这一版结果；
        // 取不到就按无图继续优化，不阻断。
        try {
            await ensurePreviewAssets(node);
        } catch {
            // 预览产物不可用时维持原有行为。
        }
        resources = promptOptimizerResources(node);
        mediaCounts.image = 0;
        mediaCounts.video = 0;
        mediaCounts.audio = 0;
        resources.forEach((item) => { mediaCounts[item.type] = (mediaCounts[item.type] || 0) + 1; });
        if (selectedVideoSegmented) {
            const duration = await readSelectedVideoDurationSeconds(node);
            selectedVideoPlan = selectedVideoSegmentDurationPlan(node, duration);
            if (!selectedVideoPlan) {
                throw new Error("无法读取候选视频时长，或时间/帧切点无效；请先确保候选视频已加载并重新运行后再优化。");
            }
        }
        const optimizerMode = segmentMode
            ? canonicalOption("context_prompt_optimizer_mode", getWidgetValue(node, "context_prompt_optimizer_mode", "whole_sequence"))
            : "whole_sequence";
        const commonPayload = {
            prompt: sourcePrompt,
            scene_guide: state.scene_guide,
            prompt_optimizer_language: state.language,
            mode: requestMode,
            context_segmented: segmentMode,
            audio_mode: segmentMode
                ? canonicalOption("audio_mode", getWidgetValue(node, "audio_mode", CONTEXT_AUDIO_GENERATED))
                : "",
            seconds: segmentMode
                ? selectedVideoPlan?.totalSeconds || Number(getWidgetValue(node, "seconds", 5)) || 5
                : Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Number(getWidgetValue(node, "seconds", 5)) || 5)),
            segment_seconds: selectedVideoPlan?.segmentSeconds
                || (segmentMode ? String(getWidgetValue(node, "segment_seconds", "") || "") : ""),
            media_counts: mediaCounts,
            resources,
            optimizer_mode: optimizerMode,
        };
        if (isImageNode(node)) {
            commonPayload.task = "h3_image";
            commonPayload.resolution = canonicalOption("resolution", getWidgetValue(node, "resolution", "2K"));
            commonPayload.aspect_ratio = canonicalOption("aspect_ratio", getWidgetValue(node, "aspect_ratio", "1:1"));
            for (const dimension of ["width", "height"]) {
                const linked = linkedInputValue(node, dimension);
                commonPayload[dimension] = Number(linked.found ? linked.value : getWidgetValue(node, dimension, 2048));
            }
        }
        let optimizedPrompt = "";
        let optimizationMarker = null;
        const sourceSegments = segmentMode ? splitContextPromptSegments(sourcePrompt) : [];
        if (segmentMode && optimizerMode === "per_segment" && sourceSegments.length >= 2) {
            optimizedPrompt = await optimizeContextSegmentsIndividually({
                node,
                sourcePrompt,
                commonPayload,
                concurrency: getWidgetValue(node, "context_prompt_optimizer_concurrency", 3),
                durationsOverride: selectedVideoPlan?.durations,
                signal: abortController.signal,
                requestId,
            });
        } else {
            const data = await requestPromptOptimization(commonPayload, abortController.signal);
            optimizedPrompt = String(data.prompt || "");
            optimizationMarker = data.marker || null;
        }
        if (node.__h3OptimizerRequestId !== requestId) return;
        const written = applyOptimizedPrompt(node, optimizedPrompt, { slotId: targetSlotId });
        if (!written) {
            setPromptOptimizerStatus(node, "idle");
            notifyPromptOptimizer(TEXT.optimizerSlotRemoved);
            return;
        }
        if (optimizationMarker) node.properties[PROMPT_AUTO_MARKER_PROP] = optimizationMarker;
        setPromptOptimizerStatus(node, "success");
        if (Number(targetSlotId) !== Number(activeSlotId(node))) {
            const writtenSlot = promptSlotById(node, targetSlotId);
            if (writtenSlot) notifyOptimizerSlotWrite(node, writtenSlot);
        }
    } catch (error) {
        if (abortController.signal.aborted || node.__h3OptimizerRequestId !== requestId || error?.name === "AbortError") return;
        setPromptOptimizerStatus(node, "error");
        notifyPromptOptimizer(error?.message || error);
    } finally {
        if (node.__h3OptimizerRequestId === requestId) {
            node.__h3OptimizerRequestId = null;
            node.__h3OptimizerAbortController = null;
            node.__h3OptimizerPending = false;
            syncPromptOptimizerButton(node);
        }
    }
}

function syncEditorMode(node) {
    syncModeWidgets(node, { adjustHeight: false });
    const widget = getWidget(node, "prompt");
    const editor = node.__h3Editor;
    const wrap = node.__h3EditorWrap;
    const domWidget = node.__h3DomWidget;
    if (!widget || !editor || !wrap || !domWidget) return;
    syncPromptExternalConnectionState(node);
    const mediaMentions = canUseMediaMentions(node);
    const raw = isRawPromptMode(node);
    hideOriginalPromptWidget(widget);
    setWidgetOption(domWidget, "canvasOnly", false);
    showDomEditorWidget(domWidget);
    editor.style.display = "block";
    wrap.style.display = "block";
    editor.dataset.placeholder = raw ? TEXT.rawPromptPlaceholder : mediaMentions ? TEXT.referencePromptPlaceholder : TEXT.promptPlaceholder;
    editor.classList.toggle("is-raw", raw);
    wrap.classList.toggle("is-raw", raw);
    syncPromptViewButton(node);
    applyNativeEditorTheme(wrap);
    if (!mediaMentions || raw) closeMentionMenu(node);
}

function handleMentionMenuKeydown(node, event) {
    const state = node?.__h3MentionMenu;
    if (!state) return false;
    if (event.key === "Escape") {
        closeMentionMenu(node);
        return true;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (state.options.length) {
            const delta = event.key === "ArrowDown" ? 1 : -1;
            state.activeIndex = (state.activeIndex + delta + state.options.length) % state.options.length;
            renderMentionMenu(node);
            state.element.querySelector(".is-active")?.scrollIntoView?.({ block: "nearest" });
        }
        return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
        const option = state.options[state.activeIndex];
        if (option) chooseMention(node, option);
        return Boolean(option);
    }
    return false;
}

function stripCaretSentinels(value) {
    return String(value ?? "").replaceAll(CARET_SENTINEL, "");
}

function makeCaretSentinel() {
    return document.createTextNode(CARET_SENTINEL);
}

function isCaretSentinelText(node) {
    return node?.nodeType === Node.TEXT_NODE && String(node.textContent || "").includes(CARET_SENTINEL);
}

function isOnlyCaretSentinelText(node) {
    return node?.nodeType === Node.TEXT_NODE && stripCaretSentinels(node.textContent) === "";
}

function isIgnorableTextNode(node) {
    return node?.nodeType === Node.TEXT_NODE && stripCaretSentinels(node.textContent).trim() === "";
}

function isMentionChip(node) {
    return node?.nodeType === Node.ELEMENT_NODE && node.classList?.contains("h3-mention-chip");
}

function deepestLeaf(node, direction) {
    let current = node;
    if (isMentionChip(current) || isDialogueBlock(current)) return current;
    while (current?.childNodes?.length) {
        if (isMentionChip(current) || isDialogueBlock(current) || current.contentEditable === "false") return current;
        current = direction === "backward"
            ? current.childNodes[current.childNodes.length - 1]
            : current.childNodes[0];
    }
    return current;
}

function adjacentLeaf(node, root, direction) {
    if (!node || node === root) return null;
    let current = node;
    while (current && current !== root) {
        const sibling = direction === "backward" ? current.previousSibling : current.nextSibling;
        if (sibling) return deepestLeaf(sibling, direction);
        current = current.parentNode;
    }
    return null;
}

function getAdjacentLeafFromCaret(range, root, direction) {
    const container = range.startContainer;
    const offset = range.startOffset;
    if (container.nodeType === Node.TEXT_NODE) {
        if (direction === "backward" && offset > 0) return null;
        if (direction === "forward" && offset < container.textContent.length) return null;
        return adjacentLeaf(container, root, direction);
    }
    if (container.nodeType === Node.ELEMENT_NODE) {
        if (direction === "backward") {
            if (offset > 0) return deepestLeaf(container.childNodes[offset - 1], "backward");
            return adjacentLeaf(container, root, "backward");
        }
        if (offset < container.childNodes.length) return deepestLeaf(container.childNodes[offset], "forward");
        return adjacentLeaf(container, root, "forward");
    }
    return null;
}

function findChipAcrossWhitespace(start, root, direction) {
    let current = start;
    const skipped = [];
    while (current) {
        if (isMentionChip(current)) return { chip: current, skipped };
        if (isIgnorableTextNode(current)) {
            skipped.push(current);
            current = adjacentLeaf(current, root, direction);
            continue;
        }
        if (current.nodeType === Node.ELEMENT_NODE && current.tagName === "BR") return null;
        return null;
    }
    return null;
}

function findLineBreakAcrossWhitespace(start, root, direction) {
    let current = start;
    const skipped = [];
    while (current) {
        if (current.nodeType === Node.ELEMENT_NODE && current.tagName === "BR") {
            return { breakNode: current, skipped };
        }
        if (isIgnorableTextNode(current)) {
            skipped.push(current);
            current = adjacentLeaf(current, root, direction);
            continue;
        }
        return null;
    }
    return null;
}

function setCaretAtNode(node, offset = 0) {
    const selection = window.getSelection?.();
    if (!selection || !node) return;
    const range = document.createRange();
    range.setStart(node, offset);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
}

function getDeletionScanStart(range, editor, direction) {
    let spacer = null;
    let start = null;
    const container = range.startContainer;
    const offset = range.startOffset;
    if (container.nodeType === Node.TEXT_NODE) {
        const text = container.textContent || "";
        if (direction === "backward") {
            const before = text.slice(0, offset);
            if (before && stripCaretSentinels(before).trim() !== "") return null;
            spacer = before ? container : null;
            start = before ? adjacentLeaf(container, editor, "backward") : getAdjacentLeafFromCaret(range, editor, "backward");
        } else {
            const after = text.slice(offset);
            if (after && stripCaretSentinels(after).trim() !== "") return null;
            spacer = after ? container : null;
            start = after ? adjacentLeaf(container, editor, "forward") : getAdjacentLeafFromCaret(range, editor, "forward");
        }
    } else {
        start = getAdjacentLeafFromCaret(range, editor, direction);
    }
    return { start, spacer, container, offset };
}

function removeSpacerText(spacer, offset, direction) {
    if (spacer?.nodeType !== Node.TEXT_NODE) return;
    if (direction === "backward") spacer.deleteData(0, offset);
    else spacer.deleteData(offset, spacer.textContent.length - offset);
    if (!spacer.textContent) spacer.remove();
}

function deleteLastVisibleChar(textNode) {
    const text = String(textNode?.textContent || "");
    let cursor = 0;
    let last = null;
    for (const char of Array.from(text)) {
        const length = char.length;
        if (char !== CARET_SENTINEL) last = { index: cursor, length };
        cursor += length;
    }
    if (!last) return false;
    textNode.deleteData(last.index, last.length);
    if (!textNode.textContent) textNode.remove();
    return true;
}

function deletePreviousVisibleCharBeforeOffset(textNode, offset) {
    if (textNode?.nodeType !== Node.TEXT_NODE) return false;
    const text = String(textNode.textContent || "");
    const limit = Math.max(0, Math.min(Number(offset) || 0, text.length));
    let cursor = 0;
    let target = null;
    for (const char of Array.from(text)) {
        const length = char.length;
        const next = cursor + length;
        if (next > limit) break;
        if (char !== CARET_SENTINEL) target = { index: cursor, length };
        cursor = next;
    }
    if (!target) return false;
    textNode.deleteData(target.index, target.length);
    setCaretAtNode(textNode, target.index);
    return true;
}

function getOrInsertCaretSentinel(chip, side) {
    if (!chip?.parentNode) return null;
    const sibling = side === "before" ? chip.previousSibling : chip.nextSibling;
    if (isCaretSentinelText(sibling)) return sibling;
    const marker = makeCaretSentinel();
    chip.parentNode.insertBefore(marker, side === "before" ? chip : chip.nextSibling);
    return marker;
}

function removeMentionChip(chip, direction = "backward") {
    if (!chip?.parentNode) return null;
    const marker = makeCaretSentinel();
    chip.parentNode.insertBefore(marker, direction === "backward" ? chip : chip.nextSibling);
    chip.remove();
    return marker;
}

function findPreviousContentFromSentinel(marker, editor) {
    let current = adjacentLeaf(marker, editor, "backward");
    const skipped = [];
    while (current) {
        if (isOnlyCaretSentinelText(current)) {
            skipped.push(current);
            current = adjacentLeaf(current, editor, "backward");
            continue;
        }
        return { node: current, skipped };
    }
    return { node: null, skipped };
}

function removeEmptyCaretMarker(marker) {
    if (isOnlyCaretSentinelText(marker)) marker.remove?.();
}

function placeCaretAfterPreviousContent(marker, editor) {
    const previous = findPreviousContentFromSentinel(marker, editor);
    if (previous.node?.nodeType === Node.TEXT_NODE) {
        setCaretAtNode(previous.node, previous.node.textContent.length);
        removeEmptyCaretMarker(marker);
        return true;
    }
    if (isMentionChip(previous.node)) {
        const afterMarker = getOrInsertCaretSentinel(previous.node, "after");
        setCaretAtNode(afterMarker, afterMarker.textContent.length);
        if (afterMarker !== marker) removeEmptyCaretMarker(marker);
        return true;
    }
    setCaretAtNode(marker, marker.textContent.length);
    return false;
}

function isSentinelBeforeChip(marker, editor) {
    const next = adjacentLeaf(marker, editor, "forward");
    return Boolean(findChipAcrossWhitespace(next, editor, "forward")?.chip);
}

function backspaceBeforeChip(editor, node) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    const marker = range.startContainer;
    if (!editor.contains(marker) || !isCaretSentinelText(marker) || !isSentinelBeforeChip(marker, editor)) return false;
    if (deletePreviousVisibleCharBeforeOffset(marker, range.startOffset)) return true;
    const previous = findPreviousContentFromSentinel(marker, editor);
    if (!previous.node) {
        if (isSentinelBeforeChip(marker, editor)) setCaretAtNode(marker, marker.textContent.length);
        else if (marker.textContent === CARET_SENTINEL) marker.remove();
        closeMentionMenu(node);
        return true;
    }
    if (previous.node.nodeType === Node.TEXT_NODE) deleteLastVisibleChar(previous.node);
    else if (isMentionChip(previous.node)) previous.node.remove();
    else if (previous.node.nodeType === Node.ELEMENT_NODE && previous.node.tagName === "BR") previous.node.remove();
    else return false;
    for (const item of previous.skipped) item.remove?.();
    setCaretAtNode(marker, marker.textContent.length);
    closeMentionMenu(node);
    return true;
}

function backspaceAtLooseSentinel(editor, node) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    const marker = range.startContainer;
    if (!editor.contains(marker) || !isCaretSentinelText(marker) || isSentinelBeforeChip(marker, editor)) return false;
    if (deletePreviousVisibleCharBeforeOffset(marker, range.startOffset)) return true;
    const previous = findPreviousContentFromSentinel(marker, editor);
    if (!previous.node || (previous.node.nodeType === Node.ELEMENT_NODE && previous.node.tagName === "BR")) return false;
    if (previous.node.nodeType === Node.TEXT_NODE) deleteLastVisibleChar(previous.node);
    else if (isMentionChip(previous.node)) previous.node.remove();
    else return false;
    for (const item of previous.skipped) item.remove?.();
    setCaretAtNode(marker, marker.textContent.length);
    closeMentionMenu(node);
    return true;
}

function deleteLineBreakNearCaret(editor, node, direction) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.startContainer)) return false;
    const scan = getDeletionScanStart(range, editor, direction);
    if (!scan) return false;
    const found = findLineBreakAcrossWhitespace(scan.start, editor, direction);
    if (!found?.breakNode) return false;
    const marker = makeCaretSentinel();
    found.breakNode.parentNode?.insertBefore(marker, found.breakNode);
    found.breakNode.remove();
    for (const item of found.skipped) item.remove?.();
    removeSpacerText(scan.spacer, scan.offset, direction);
    placeCaretAfterPreviousContent(marker, editor);
    closeMentionMenu(node);
    return true;
}

function blockNativeSentinelDeletion(editor) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    const marker = range.startContainer;
    if (!editor.contains(marker) || !isCaretSentinelText(marker)) return false;
    if (stripCaretSentinels(marker.textContent || "") !== "") return false;
    const previous = adjacentLeaf(marker, editor, "backward");
    const next = adjacentLeaf(marker, editor, "forward");
    return Boolean(
        findChipAcrossWhitespace(previous, editor, "backward")?.chip
        || findChipAcrossWhitespace(next, editor, "forward")?.chip
    );
}

function deleteChipNearCaret(editor, node, direction) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    const editorNode = range.startContainer;
    if (!editor.contains(editorNode)) return false;
    const directChip = editorNode.nodeType === Node.ELEMENT_NODE
        ? editorNode.closest?.(".h3-mention-chip")
        : editorNode.parentElement?.closest?.(".h3-mention-chip");
    if (directChip && editor.contains(directChip)) {
        const marker = removeMentionChip(directChip, direction);
        setCaretAtNode(marker, marker.textContent.length);
        closeMentionMenu(node);
        return true;
    }
    const scan = getDeletionScanStart(range, editor, direction);
    if (!scan) return false;
    const found = findChipAcrossWhitespace(scan.start, editor, direction);
    if (!found?.chip) return false;
    const marker = removeMentionChip(found.chip, direction);
    for (const item of found.skipped) item.remove?.();
    removeSpacerText(scan.spacer, scan.offset, direction);
    setCaretAtNode(marker, marker.textContent.length);
    closeMentionMenu(node);
    return true;
}

function insertEditorLineBreak(editor) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount) return false;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return false;
    range.deleteContents();
    const br = document.createElement("br");
    const marker = document.createTextNode("\u200B");
    const fragment = document.createDocumentFragment();
    fragment.append(br, marker);
    range.insertNode(fragment);
    const caret = document.createRange();
    caret.setStart(marker, marker.textContent.length);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    return true;
}

function insertPlainText(editor, text) {
    if (document.execCommand?.("insertText", false, text)) return;
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const node = document.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
}

function pastedMentionCandidates(node, includeDisabled = false) {
    if (!canUseMediaMentions(node)) return [];
    const labels = {
        image: ["\u56fe\u7247", "Image", "image", "Picture", "picture"],
        video: ["\u89c6\u9891", "Video", "video"],
        audio: ["\u97f3\u9891", "Audio", "audio"],
    };
    const candidates = [];
    const seen = new Set();
    // Raw text renders a disabled reference as @filename. Keep it parseable
    // while editing without adding disabled files to the normal @ picker.
    const options = includeDisabled ? mediaLoaderReferenceOptions(node, true) || mentionOptions(node) : mentionOptions(node);
    for (const option of options) {
        const aliases = new Set();
        if (option.fullLabel) aliases.add(`@${option.fullLabel}`);
        if (option.token) aliases.add(option.token);
        if (!option.disabled) {
            for (const prefix of labels[option.type] || []) {
                aliases.add(`@${prefix}${option.ordinal}`);
                aliases.add(`@${prefix} ${option.ordinal}`);
            }
        }
        for (const raw of aliases) {
            const value = String(raw || "");
            const key = value.toLocaleLowerCase();
            if (!value || seen.has(key)) continue;
            seen.add(key);
            candidates.push({ raw: value, option });
        }
    }
    return candidates.sort((left, right) => right.raw.length - left.raw.length);
}

function pastedOfficialMediaTagMatch(node, value, cursor) {
    if (!canUseMediaMentions(node)) return null;
    const match = String(value || "").slice(cursor).match(/^<\s*(picture|video|audio)\s*(\d+)\s*>/i);
    if (!match) return null;
    const type = match[1].toLowerCase() === "picture" ? "image" : match[1].toLowerCase();
    const ordinal = Number(match[2]);
    if (!Number.isFinite(ordinal) || ordinal <= 0) return null;
    const live = mentionOptions(node);
    const resolved = live.find((option) => option.type === type && Number(option.ordinal) === ordinal);
    const tag = type === "image" ? `<Picture ${ordinal}>` : type === "video" ? `<Video ${ordinal}>` : `<Audio ${ordinal}>`;
    const fallbackLabel = `${LABELS[type] || type}${ordinal}`;
    return {
        raw: match[0],
        option: resolved || {
            type,
            tag,
            token: `@${fallbackLabel}`,
            label: fallbackLabel,
            fullLabel: fallbackLabel,
            ordinal,
            referenceMode: referenceMentionMode(node),
            sourceId: null,
            sourceSlot: 0,
            previewUrl: "",
            unresolved: true,
            pending: true,
        },
    };
}

function appendPastedText(fragment, text) {
    let last = null;
    String(text || "").split("\n").forEach((part, index) => {
        if (index) {
            last = document.createElement("br");
            fragment.append(last);
        }
        if (part) {
            last = document.createTextNode(part);
            fragment.append(last);
        }
    });
    return last;
}

function insertTextWithMentionChips(node, editor, text) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount || !editor.contains(selection.anchorNode)) return false;
    const range = selection.getRangeAt(0);
    const value = String(text || "");
    if (!value) return false;
    const candidates = pastedMentionCandidates(node);
    range.deleteContents();
    const fragment = document.createDocumentFragment();
    let plainStart = 0;
    let cursor = 0;
    while (cursor < value.length) {
        const match = pastedOfficialMediaTagMatch(node, value, cursor)
            || candidates.find((candidate) => value.slice(cursor, cursor + candidate.raw.length).toLocaleLowerCase() === candidate.raw.toLocaleLowerCase());
        if (!match) {
            cursor += 1;
            continue;
        }
        if (plainStart < cursor) appendPastedText(fragment, value.slice(plainStart, cursor));
        fragment.append(document.createTextNode(CARET_SENTINEL));
        fragment.append(makeMentionChip(match.option));
        fragment.append(document.createTextNode(CARET_SENTINEL));
        cursor += match.raw.length;
        plainStart = cursor;
    }
    if (plainStart < value.length) appendPastedText(fragment, value.slice(plainStart));
    const caretMarker = document.createTextNode(CARET_SENTINEL);
    fragment.append(caretMarker);
    range.insertNode(fragment);
    const caret = document.createRange();
    caret.setStart(caretMarker, caretMarker.textContent.length);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    return true;
}

function ensurePromptEditor(node) {
    if (node.__h3Editor) {
        preparePromptEditorForUndo(node.__h3Editor);
        return;
    }
    if (typeof document === "undefined" || typeof node.addDOMWidget !== "function") return;
    // A workflow tab can deactivate and reactivate the same node instance.
    // `onRemoved` clears the DOM editor, but older builds left its DOM widget
    // in `node.widgets`. Adding another one on every activation makes ComfyUI
    // allocate the editor row repeatedly and the node grows on each tab switch.
    removePromptEditorWidgets(node);
    ensurePromptUndoRedoShield();
    patchLiteGraphPromptProcessKey();
    const widget = getWidget(node, "prompt");
    if (!widget) return;
    hideOriginalPromptWidget(widget);
    const wrap = document.createElement("div");
    wrap.className = "h3-prompt-editor-wrap";
    wrap.style.minHeight = "0px";
    applyNativeEditorTheme(wrap);
    const editor = document.createElement("div");
    editor.className = "comfy-multiline-input h3-prompt-editor";
    editor.contentEditable = "true";
    preparePromptEditorForUndo(editor);
    editor.__h3PromptNode = node;
    editor.tabIndex = 0;
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-label", "prompt");
    editor.dataset.placeholder = canUseMediaMentions(node) ? TEXT.referencePromptPlaceholder : TEXT.promptPlaceholder;
    editor.spellcheck = false;
    const editorTools = document.createElement("div");
    editorTools.className = "h3-prompt-editor-tools";
    const optimizerStatus = document.createElement("div");
    optimizerStatus.className = "h3-prompt-editor-status";
    optimizerStatus.hidden = true;
    optimizerStatus.setAttribute("role", "status");
    optimizerStatus.setAttribute("aria-live", "polite");
    const optimizerStatusSpinner = document.createElement("span");
    optimizerStatusSpinner.className = "h3-prompt-editor-status-spinner";
    const optimizerStatusText = document.createElement("span");
    optimizerStatusText.className = "h3-prompt-editor-status-text";
    const optimizerCancelButton = document.createElement("button");
    optimizerCancelButton.type = "button";
    optimizerCancelButton.className = "h3-prompt-editor-status-cancel";
    optimizerCancelButton.textContent = "\u25a0";
    optimizerCancelButton.title = TEXT.optimizerCancel;
    optimizerCancelButton.setAttribute("aria-label", TEXT.optimizerCancel);
    optimizerCancelButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
    });
    optimizerCancelButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        cancelPromptOptimization(node);
    });
    optimizerStatus.append(optimizerStatusSpinner, optimizerStatusText, optimizerCancelButton);
    const slotSwitch = document.createElement("div");
    slotSwitch.className = "h3-prompt-slot-switch";
    slotSwitch.setAttribute("role", "group");
    slotSwitch.setAttribute("aria-label", "Prompt slots");
    // 槽位溢出时滚轮横滚，同时阻止事件穿透到画布触发缩放。
    slotSwitch.addEventListener("wheel", (event) => {
        if (slotSwitch.scrollWidth <= slotSwitch.clientWidth) return;
        event.preventDefault();
        event.stopPropagation();
        slotSwitch.scrollLeft += event.deltaY || event.deltaX || 0;
    }, { passive: false });
    const sourceSwitch = document.createElement("div");
    sourceSwitch.className = "h3-prompt-source-switch";
    sourceSwitch.setAttribute("role", "group");
    sourceSwitch.setAttribute("aria-label", "Prompt source");
    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.className = "h3-prompt-editor-tool h3-prompt-editor-view-toggle";
    viewButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
    });
    viewButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        // 槽位拖到最左端松手可能落在这颗按钮上：别当成"切换视图"。
        if (promptSlotDragConsumeClick()) return;
        togglePromptView(node);
    });
    const optimizeButton = document.createElement("button");
    optimizeButton.type = "button";
    optimizeButton.className = "h3-prompt-editor-tool h3-prompt-editor-optimize";
    optimizeButton.textContent = "\u2726";
    optimizeButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
    });
    optimizeButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        // 拖到最左端松手（指针压在这颗 ✦ 上）绝不能顺手发起一次优化。
        if (promptSlotDragConsumeClick()) return;
        optimizePromptFromEditor(node);
    });
    editorTools.append(slotSwitch, sourceSwitch, optimizeButton, viewButton);
    editor.addEventListener("beforeinput", (event) => {
        if (isRawPromptMode(node)) {
            node.__h3DialogueHashHandled = false;
            return;
        }
        if (node.__h3DialogueHashHandled) {
            node.__h3DialogueHashHandled = false;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            return;
        }
        if (event.inputType === "insertText" && event.data === "#" && insertDialogueBlockAtSelection(node, editor)) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        if (event.inputType === "insertText" && event.data === "~" && insertSegmentDividerAtSelection(node, editor)) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        if (canUseMediaMentions(node) && event.data === "@") setTimeout(() => syncMentionMenuToCaret(node, editor), 0);
    });
    editor.addEventListener("input", (event) => {
        const raw = isRawPromptMode(node);
        if (raw) node.__h3RawPromptNeedsSync = true;
        clearEditorFallbackFlag(node);
        syncPromptFromEditor(node);
        if (event?.isComposing || event?.inputType === "insertCompositionText" || node.__h3PromptComposing) {
            if (!raw) syncMentionMenuToCaret(node, editor);
            return;
        }
        pushPromptHistory(node);
        if (raw) {
            closeMentionMenu(node);
            return;
        }
        syncMentionMenuToCaret(node, editor);
    });
    editor.addEventListener("compositionstart", () => {
        node.__h3PromptComposing = true;
    });
    editor.addEventListener("compositionend", () => {
        node.__h3PromptComposing = false;
        if (isRawPromptMode(node)) node.__h3RawPromptNeedsSync = true;
        syncPromptFromEditor(node);
        pushPromptHistory(node);
    });
    editor.addEventListener("focus", () => {
        activePromptNode = node;
        applyNativeEditorTheme(wrap);
        // Focusing the editor must not open the picker by itself. It should only
        // appear when the caret is actually inside a freshly typed @ query.
        if (isRawPromptMode(node)) closeMentionMenu(node);
        else syncMentionMenuToCaret(node, editor);
    });
    editor.addEventListener("pointerdown", () => {
        activePromptNode = node;
    }, true);
    editor.addEventListener("keyup", (event) => {
        if (isRawPromptMode(node) || !canUseMediaMentions(node) || ["ArrowUp", "ArrowDown", "Enter", "Escape", "Tab"].includes(event.key)) return;
        syncMentionMenuToCaret(node, editor);
        event.stopPropagation();
    });
    editor.addEventListener("keydown", (event) => {
        if (isPromptUndoRedoEvent(event)) {
            handlePromptHistoryKeydown(node, event);
        }
    }, true);
    editor.addEventListener("keydown", (event) => {
        const key = String(event.key || "").toLowerCase();
        if ((event.ctrlKey || event.metaKey) && key === "s") {
            syncPromptFromEditor(node);
            event.preventDefault();
            return;
        }
        const raw = isRawPromptMode(node);
        if (raw) closeMentionMenu(node);
        if (!raw && handleMentionMenuKeydown(node, event)) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!raw && event.key === "#" && !event.ctrlKey && !event.metaKey && !event.altKey && insertDialogueBlockAtSelection(node, editor)) {
            event.preventDefault();
            event.stopPropagation();
            node.__h3DialogueHashHandled = true;
            setTimeout(() => { node.__h3DialogueHashHandled = false; }, 0);
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        if (!raw && event.key === "~" && !event.ctrlKey && !event.metaKey && !event.altKey && insertSegmentDividerAtSelection(node, editor)) {
            event.preventDefault();
            event.stopPropagation();
            node.__h3DialogueHashHandled = true;
            setTimeout(() => { node.__h3DialogueHashHandled = false; }, 0);
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        const dialogue = dialogueBlockAtSelection(editor);
        if (event.key === "Enter" && dialogue && !event.shiftKey) {
            event.preventDefault();
            event.stopPropagation();
            exitDialogueBlock(node, editor, dialogue);
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        if (event.key === "Enter" && dialogue && event.shiftKey && insertEditorLineBreak(editor)) {
            event.preventDefault();
            event.stopPropagation();
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        if (event.key === "Backspace" && (
            backspaceDialogueBoundary(editor, node)
            || deleteLineBreakNearCaret(editor, node, "backward")
            || deleteChipNearCaret(editor, node, "backward")
            || backspaceBeforeChip(editor, node)
            || backspaceAtLooseSentinel(editor, node)
            || blockNativeSentinelDeletion(editor)
        )) {
            event.preventDefault();
            syncPromptFromEditor(node);
            pushPromptHistory(node);
        } else if (event.key === "Delete" && deleteChipNearCaret(editor, node, "forward")) {
            event.preventDefault();
            syncPromptFromEditor(node);
            pushPromptHistory(node);
        } else if (event.key === "Enter" && insertEditorLineBreak(editor)) {
            event.preventDefault();
            closeMentionMenu(node);
            syncPromptFromEditor(node);
            pushPromptHistory(node);
        } else if (event.key === "Escape") {
            closeMentionMenu(node);
        }
        event.stopPropagation();
    });
    editor.addEventListener("paste", (event) => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        const text = event.clipboardData?.getData("text/plain") || "";
        if (isRawPromptMode(node)) {
            insertPlainText(editor, text);
            node.__h3RawPromptNeedsSync = true;
            syncPromptFromEditor(node);
            pushPromptHistory(node);
            return;
        }
        insertTextWithMentionChips(node, editor, text);
        syncPromptFromEditor(node);
        pushPromptHistory(node);
        syncMentionMenuToCaret(node, editor);
    });
    editor.addEventListener("blur", () => {
        syncPromptFromEditor(node);
        setTimeout(() => {
            if (!node.__h3MentionMenu?.element?.matches?.(":hover")) closeMentionMenu(node);
        }, 160);
    });
    wrap.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
        if (!event.target?.closest?.(".h3-mention-chip")) closeMentionMenu(node);
    });
    const wheelHandler = (event) => {
        const editorFocused = document.activeElement === editor;
        const horizontal = Math.abs(event.deltaX || 0) > Math.abs(event.deltaY || 0);
        const maxScrollTop = Math.max(0, editor.scrollHeight - editor.clientHeight);
        const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || 16;
        const deltaY = event.deltaMode === 1
            ? event.deltaY * lineHeight
            : event.deltaMode === 2
                ? event.deltaY * editor.clientHeight
                : event.deltaY;
        if (!editorFocused) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            app.canvas?.processMouseWheel?.(event);
            return;
        }
        if (!event.ctrlKey && !horizontal && maxScrollTop > 0 && deltaY) {
            const next = Math.max(0, Math.min(maxScrollTop, editor.scrollTop + deltaY));
            if (next !== editor.scrollTop) {
                editor.scrollTop = next;
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation?.();
                return;
            }
        }
        if (!event.ctrlKey && !horizontal && maxScrollTop > 0) {
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        app.canvas?.processMouseWheel?.(event);
    };
    editor.addEventListener("wheel", wheelHandler, { passive: false, capture: true });
    wrap.addEventListener("wheel", wheelHandler, { passive: false });
    wrap.append(editor, optimizerStatus, editorTools);
    node.__h3Editor = editor;
    node.__h3EditorWrap = wrap;
    node.__h3PromptEditorTools = editorTools;
    node.__h3PromptSlotSwitch = slotSwitch;
    node.__h3PromptSourceSwitch = sourceSwitch;
    node.__h3PromptViewButton = viewButton;
    node.__h3PromptOptimizeButton = optimizeButton;
    node.__h3PromptOptimizerStatus = optimizerStatus;
    node.__h3PromptOptimizerStatusText = optimizerStatusText;
    syncPromptExternalConnectionState(node);
    renderEditorFromNode(node);
    syncPromptOptimizerButton(node);
    syncPromptSourceButton(node);
    syncSlotNameButton(node);
    resetPromptHistory(node);
    const domWidget = node.addDOMWidget("h3_prompt_mentions", "h3_prompt_mentions", wrap, {
        getValue: () => String(getWidget(node, "prompt")?.value || ""),
        setValue: (value) => {
            const promptWidget = getWidget(node, "prompt");
            if (promptWidget) promptWidget.value = String(value || "");
            renderEditorFromNode(node);
        },
        margin: 10,
        serialize: false,
        // ComfyUI 右侧栏「参数」页会把节点 widget 按侧栏宽度重新渲染一份，
        // 其 WidgetLegacy.draw() 会执行 C.width = parentElement.clientWidth，
        // 把本控件的宽度字段改成侧栏宽度（约 271），节点内的控件随之变窄。
        // hideInPanel 让该控件不出现在侧栏列表里，从源头避免这次宽度覆写。
        hideInPanel: true,
        getMinHeight: () => 50,
        afterResize: () => {
            applyNativeEditorTheme(wrap);
            node._widgetSlotsDirty = true;
            node.setDirtyCanvas?.(true, true);
        },
        onDraw: () => applyNativeEditorTheme(wrap),
    });
    if (!domWidget) {
        restoreOriginalPromptWidget(widget);
        wrap.remove();
        node.__h3Editor = null;
        node.__h3EditorWrap = null;
        node.__h3PromptEditorTools = null;
        node.__h3PromptSlotSwitch = null;
        node.__h3PromptSourceSwitch = null;
        node.__h3PromptSlotNameGroup = null;
        node.__h3PromptViewButton = null;
        node.__h3PromptOptimizeButton = null;
        return;
    }
    node.__h3DomWidget = domWidget;
    domWidget.serialize = false;
    setWidgetOption(domWidget, "serialize", false);
    setWidgetOption(domWidget, "canvasOnly", false);
    domWidget.__h3EditorType = domWidget.type;
    domWidget.__h3EditorComputeSize = domWidget.computeSize;
    const domIndex = node.widgets?.indexOf(domWidget) ?? -1;
    const promptIndex = node.widgets?.indexOf(widget) ?? -1;
    if (domIndex >= 0 && promptIndex >= 0 && domIndex !== promptIndex + 1) {
        node.widgets.splice(domIndex, 1);
        const nextPromptIndex = node.widgets.indexOf(widget);
        node.widgets.splice(nextPromptIndex + 1, 0, domWidget);
    }
    syncEditorMode(node);
    repairNodeLayout(node);
}

function installPromptEditorSoon(node) {
    if (!node || node.__h3PromptInstallPending || node.__h3PromptInstallRetry || node.__h3Editor) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now < (Number(node.__h3PromptInstallNextAt) || 0)) return;
    node.__h3PromptInstallPending = true;
    const run = () => {
        node.__h3PromptInstallPending = false;
        ensurePromptEditor(node);
        if (node.__h3Editor) {
            if (restorePromptEditorStableSize(node)) repairNodeLayout(node);
            node.__h3PromptInstallAttempts = 0;
            node.__h3PromptInstallNextAt = 0;
            return;
        }
        const attempts = Math.min(8, (Number(node.__h3PromptInstallAttempts) || 0) + 1);
        const delay = Math.min(2000, 120 * (2 ** Math.min(attempts - 1, 4)));
        node.__h3PromptInstallAttempts = attempts;
        node.__h3PromptInstallNextAt = (typeof performance !== "undefined" ? performance.now() : Date.now()) + delay;
        node.__h3PromptInstallRetry = setTimeout(() => {
            node.__h3PromptInstallRetry = null;
            installPromptEditorSoon(node);
        }, delay);
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 0);
}

function removePromptEditorWidgets(node) {
    if (!Array.isArray(node?.widgets)) return false;
    const stale = node.widgets.filter((widget) =>
        widget === node.__h3DomWidget || String(widget?.name || "") === "h3_prompt_mentions"
    );
    if (!stale.length) return false;
    for (const widget of stale) {
        try { widget.element?.remove?.(); } catch { /* Already detached. */ }
    }
    const next = node.widgets.filter((widget) => !stale.includes(widget));
    node.widgets = next;
    if (Array.isArray(node._widgets)) node._widgets = next;
    node.__h3DomWidget = null;
    node._widgetSlotsDirty = true;
    refreshVueNodeWidgets(node);
    return true;
}

function updatePromptEditor(node) {
    if (!node.__h3Editor) {
        installPromptEditorSoon(node);
        return;
    }
    const editor = node.__h3Editor;
    if (!editor) return;
    preparePromptEditorForUndo(editor);
    syncEditorMode(node);
}

function isTransportInputName(name) {
    const value = String(name || "");
    return /^media_[0-9]+$/i.test(value)
        || /^media_type_[0-9]+$/i.test(value)
        || value === "media_slots"
        || value === "prompt_optimizer_resources"
        || value === "prompt_optimizer_marker"
        || value === "prompt_optimizer_prompt_connected";
}

function removeInputSlot(node, index) {
    const input = node?.inputs?.[index];
    if (!input) return false;
    if (input.link != null) {
        try {
            node.disconnectInput?.(index);
        } catch {
            // Ignore and fall through to hard removal.
        }
        if (input.link != null) {
            try {
                node.graph?.removeLink?.(input.link);
            } catch {
                // Ignore - the slot is going away either way.
            }
            input.link = null;
        }
    }
    if (typeof node.removeInput === "function") node.removeInput(index);
    else node.inputs.splice(index, 1);
    return true;
}

function pruneTransportInputs(nodeData) {
    const sections = [nodeData?.input?.required, nodeData?.input?.optional];
    let changed = false;
    for (const section of sections) {
        if (!section || typeof section !== "object") continue;
        for (const name of Object.keys(section)) {
            if (!isTransportInputName(name)) continue;
            delete section[name];
            changed = true;
        }
    }
    for (const section of [nodeData?.input_order?.required, nodeData?.input_order?.optional]) {
        if (!Array.isArray(section)) continue;
        const filtered = section.filter((name) => !isTransportInputName(name));
        if (filtered.length !== section.length) {
            section.splice(0, section.length, ...filtered);
            changed = true;
        }
    }
    if (Array.isArray(nodeData?.inputs)) {
        const nextInputs = nodeData.inputs.filter((input) => !isTransportInputName(input?.name));
        if (nextInputs.length !== nodeData.inputs.length) {
            nodeData.inputs = nextInputs;
            changed = true;
        }
    }
    return changed;
}

function pruneTransportInputsFromNode(node, { requestLayout = true, force = false } = {}) {
    if (!node || (!force && !isTarget(node))) return false;
    let changed = false;
    if (Array.isArray(node.inputs)) {
        for (let index = node.inputs.length - 1; index >= 0; index -= 1) {
            const input = node.inputs[index];
            const name = String(input?.name || "");
            if (!isTransportInputName(name)) continue;
            if (/^media_\d+$/i.test(name) && input.link != null) {
                convertNativeMediaConnection(node, index);
            }
            removeInputSlot(node, index);
            changed = true;
        }
    }
    if (Array.isArray(node.widgets)) {
        const stale = node.widgets.filter((widget) => /^media_type_\d+$/i.test(String(widget?.name || "")));
        if (stale.length) {
            for (const widget of stale) {
                try { widget.element?.remove?.(); } catch { /* Already detached. */ }
            }
            node.widgets = node.widgets.filter((widget) => !stale.includes(widget));
            if (Array.isArray(node._widgets)) {
                node._widgets = node._widgets.filter((widget) => !stale.includes(widget));
            }
            refreshVueNodeWidgets(node);
            changed = true;
        }
    }
    reindexNativeInputLinks(node);
    if (changed) {
        node._widgetSlotsDirty = true;
        app.graph?.change?.();
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
        if (requestLayout) repairNodeLayout(node);
    }
    return changed;
}

function setConfiguredWidgetValue(node, name, value) {
    const widget = getWidget(node, name);
    if (!widget || value === undefined) return;
    widget.value = value;
    if (widget._state) widget._state.value = value;
}

function bindPromptOptimizerWidgetCallbacks(node) {
    const names = [
        "prompt_optimizer_settings",
        "prompt_optimizer_scene_guide",
        "context_prompt_optimizer_mode",
        "context_prompt_optimizer_concurrency",
    ];
    for (const name of names) {
        const widget = getWidget(node, name);
        if (!widget || widget.__h3PromptOptimizerCallbackBound) continue;
        widget.__h3PromptOptimizerCallbackBound = true;
        const original = widget.callback;
        widget.callback = (value) => {
            if (name === "prompt_optimizer_settings") {
                resetPromptOptimizerSettingsToggle(node);
                if (asBoolean(value, false)) openPromptOptimizerSettings(node);
                node.setDirtyCanvas?.(true, true);
                return;
            }
            original?.call(widget, value);
            if (name === "prompt_optimizer_scene_guide") widget.value = ZH_BROWSER
                ? (PROMPT_GUIDES.find((item) => item.value === canonicalPromptGuide(value))?.zh || value)
                : (PROMPT_GUIDES.find((item) => item.value === canonicalPromptGuide(value))?.en || value);
            if (name === "context_prompt_optimizer_mode") {
                widget.value = OPTION_DEFS.context_prompt_optimizer_mode[
                    canonicalOption(name, value)
                ] || widget.value;
                syncModeWidgets(node);
                repairNodeLayout(node);
            }
            syncPromptOptimizerButton(node);
            node.setDirtyCanvas?.(true, true);
            app.graph?.change?.();
        };
    }
}

function repairConfiguredWidgetValues(node, info) {
    if (isImageNode(node)) return;
    const raw = Array.isArray(info?.widgets_values) ? [...info.widgets_values] : [];
    if (!raw.length) return;

    const defaults = {
        mode: MODE_IMAGE,
        prompt: "",
        resolution: "480P",
        aspect_ratio: "16:9",
        width: 1344,
        height: 768,
        seconds: 5,
        advanced: false,
        fps: 24,
        keyframe_role: KEYFRAME_FIRST,
        ref_image_size: REF_IMAGE_1K,
        reference_mention_mode: "index",
        prompt_optimizer_settings: false,
        prompt_optimizer_scene_guide: "none",
    };
    const names = Object.keys(defaults);
    const contextSegments = isContextSegmentsNode(node);
    if (isSelectedVideoContextNode(node)) {
        const selectedDefaults = {
            mode: MODE_IMAGE,
            prompt: "",
            advanced: false,
            keyframe_role: KEYFRAME_FIRST,
            ref_image_size: REF_IMAGE_1K,
            reference_mention_mode: "index",
            prompt_optimizer_settings: false,
            prompt_optimizer_scene_guide: "none",
            segment_mode: SELECTED_VIDEO_SEGMENT_WHOLE,
            segment_cuts: "",
            context_length: GUIDE_CONTEXT_FRAME_GRID[0],
            continuity_mode: CONTINUITY_LATENT,
            context_prompt_optimizer_mode: "whole_sequence",
            context_prompt_optimizer_concurrency: 3,
        };

        // Current selected-video schema is:
        // mode, prompt, segment_mode, segment_cuts, context_length,
        // continuity_mode, advanced, then the advanced controls.
        //
        // Some ComfyUI workflow snapshots contain an extra null placeholder
        // after the prompt, producing:
        // mode, prompt, null, segment_mode, segment_cuts, ...
        // The generic Easy/context migration handles this case, but the
        // selected-video node used to read raw positions directly. That made
        // every field after the placeholder shift, with segment_mode falling
        // back to whole_video and the stale mode label landing in segment_cuts.
        const values = [...raw];
        if (values.length < 14) return;

        const named = info?.widgets_values_named && typeof info.widgets_values_named === "object"
            ? info.widgets_values_named
            : {};

        const isSelectedSegmentMode = (value) => Object.prototype.hasOwnProperty.call(
            OPTION_DEFS.selected_video_segment_mode,
            canonicalOption("selected_video_segment_mode", value),
        );
        const placeholderAfterPrompt = values.length > 3
            && (values[2] == null || String(values[2]).trim() === "")
            && isSelectedSegmentMode(values[3]);
        if (placeholderAfterPrompt) values.splice(2, 1);

        const namedValue = (name) => named[name];
        const optionValue = (widgetName, optionName, positional, fallback) => {
            const normalize = (value) => canonicalOption(optionName, value);
            const positionalValue = normalize(positional);
            if (Object.prototype.hasOwnProperty.call(OPTION_DEFS[optionName], positionalValue)) {
                return positionalValue;
            }
            const namedNormalized = normalize(namedValue(widgetName));
            if (Object.prototype.hasOwnProperty.call(OPTION_DEFS[optionName], namedNormalized)) {
                return namedNormalized;
            }
            return fallback;
        };
        const stringValue = (name, positional, fallback) => {
            if (typeof positional === "string") return positional;
            return typeof namedValue(name) === "string" ? namedValue(name) : fallback;
        };
        const strictBoolean = (value) => {
            if (typeof value === "boolean") return value;
            if (typeof value === "number" && Number.isFinite(value)) return value !== 0;
            if (typeof value !== "string") return null;
            const normalized = value.trim().toLowerCase();
            if (["1", "true", "on", "yes"].includes(normalized)) return true;
            if (["0", "false", "off", "no", ""].includes(normalized)) return false;
            return null;
        };
        const booleanValue = (name, positional, fallback) => {
            const parsed = strictBoolean(positional);
            if (parsed !== null) return parsed;
            const namedParsed = strictBoolean(namedValue(name));
            return namedParsed === null ? fallback : namedParsed;
        };
        const numberValue = (name, positional, fallback) => {
            const parsed = Number(positional);
            if (Number.isFinite(parsed)) return parsed;
            const namedParsed = Number(namedValue(name));
            return Number.isFinite(namedParsed) ? namedParsed : fallback;
        };

        const selectedMode = optionValue("mode", "mode", values[0], selectedDefaults.mode);
        const selectedSegmentMode = optionValue(
            "segment_mode",
            "selected_video_segment_mode",
            values[2],
            selectedDefaults.segment_mode,
        );
        const selectedContinuityMode = optionValue(
            "continuity_mode",
            "continuity_mode",
            values[5],
            selectedDefaults.continuity_mode,
        );
        const normalizedContinuityMode = Object.prototype.hasOwnProperty.call(OPTION_DEFS.continuity_mode, selectedContinuityMode)
            ? selectedContinuityMode
            : selectedDefaults.continuity_mode;
        const selectedContextGrid = AV_CONTINUITY_MODES.has(normalizedContinuityMode)
            ? AV_CONTEXT_FRAME_GRID
            : GUIDE_CONTEXT_FRAME_GRID;
        const rawContextLength = numberValue("context_length", values[4], selectedDefaults.context_length);
        const normalizedContextLength = Number.isFinite(rawContextLength)
            ? selectedContextGrid.reduce(
                (best, candidate) => Math.abs(candidate - rawContextLength) < Math.abs(best - rawContextLength) ? candidate : best,
                selectedContextGrid[0],
            )
            : selectedContextGrid[0];
        const selectedValues = {
            mode: Object.prototype.hasOwnProperty.call(OPTION_DEFS.mode, selectedMode)
                ? selectedMode : selectedDefaults.mode,
            prompt: stringValue("prompt", values[1], selectedDefaults.prompt),
            keyframe_role: optionValue("keyframe_role", "keyframe_role", values[7], selectedDefaults.keyframe_role),
            ref_image_size: optionValue("ref_image_size", "ref_image_size", values[8], selectedDefaults.ref_image_size),
            reference_mention_mode: optionValue("reference_mention_mode", "reference_mention_mode", values[9], selectedDefaults.reference_mention_mode),
            prompt_optimizer_settings: false,
            prompt_optimizer_scene_guide: canonicalPromptGuide(
                stringValue("prompt_optimizer_scene_guide", values[11], selectedDefaults.prompt_optimizer_scene_guide),
            ),
            segment_mode: selectedSegmentMode,
            segment_cuts: stringValue("segment_cuts", values[3], selectedDefaults.segment_cuts),
            context_length: normalizedContextLength,
            continuity_mode: normalizedContinuityMode,
            context_prompt_optimizer_mode: optionValue(
                "context_prompt_optimizer_mode",
                "context_prompt_optimizer_mode",
                values[12],
                selectedDefaults.context_prompt_optimizer_mode,
            ),
            context_prompt_optimizer_concurrency: Math.max(
                1,
                Math.min(20, numberValue(
                    "context_prompt_optimizer_concurrency",
                    values[13],
                    selectedDefaults.context_prompt_optimizer_concurrency,
                )),
            ),
            advanced: booleanValue("advanced", values[6], selectedDefaults.advanced),
        };
        // A whole-video snapshot can carry the old localized mode label in
        // the cut-point slot. It is not a valid cut list and must not reappear
        // when the user later switches to time/frame splitting.
        if (selectedValues.segment_mode === SELECTED_VIDEO_SEGMENT_WHOLE
            || isSelectedSegmentMode(selectedValues.segment_cuts)) {
            selectedValues.segment_cuts = selectedDefaults.segment_cuts;
        }
        for (const name of Object.keys(selectedDefaults)) setConfiguredWidgetValue(node, name, selectedValues[name]);
        info.widgets_values = [
            selectedValues.mode,
            selectedValues.prompt,
            selectedValues.segment_mode,
            selectedValues.segment_cuts,
            selectedValues.context_length,
            selectedValues.continuity_mode,
            selectedValues.advanced,
            selectedValues.keyframe_role,
            selectedValues.ref_image_size,
            selectedValues.reference_mention_mode,
            selectedValues.prompt_optimizer_settings,
            selectedValues.prompt_optimizer_scene_guide,
            selectedValues.context_prompt_optimizer_mode,
            selectedValues.context_prompt_optimizer_concurrency,
        ];
        info.widgets_values_named = {
            ...(info.widgets_values_named && typeof info.widgets_values_named === "object" ? info.widgets_values_named : {}),
            ...selectedValues,
        };
        return;
    }
    const values = raw;
    // Context workflows saved before the audio-mode row existed have the
    // prompt directly after mode. Normalize that in-memory before restoring
    // the named widgets so the current workflow files remain usable.
    if (contextSegments && !Object.prototype.hasOwnProperty.call(OPTION_DEFS.audio_mode, canonicalOption("audio_mode", values[1]))) {
        values.splice(1, 0, CONTEXT_AUDIO_GENERATED);
    }
    // Some ComfyUI workflow versions serialize an extra null placeholder
    // after the prompt widget. Remove it before restoring the named rows so
    // resolution, dimensions, duration, and the advanced values stay aligned.
    const resolutionAt = canonicalOption("resolution", values[contextSegments ? 3 : 2]);
    const nextResolution = canonicalOption("resolution", values[contextSegments ? 4 : 3]);
    const hasResolution = Object.prototype.hasOwnProperty.call(OPTION_DEFS.resolution, resolutionAt);
    const hasShiftedResolution = Object.prototype.hasOwnProperty.call(OPTION_DEFS.resolution, nextResolution);
    if (!hasResolution && hasShiftedResolution) values.splice(2, 1);

    const modeIndex = 0;
    const audioModeIndex = contextSegments ? 1 : -1;
    const promptIndex = contextSegments ? 2 : 1;
    const resolutionIndex = contextSegments ? 3 : 2;
    const aspectRatioIndex = contextSegments ? 4 : 3;
    const widthIndex = contextSegments ? 5 : 4;
    const heightIndex = contextSegments ? 6 : 5;
    const secondsIndex = contextSegments ? 7 : 6;
    const segmentSecondsIndex = contextSegments ? 8 : -1;
    const contextLengthIndex = contextSegments ? 9 : -1;
    const continuityModeIndex = contextSegments ? 10 : -1;
    const advancedIndex = contextSegments ? 11 : 7;
    const fpsIndex = contextSegments ? 12 : 8;
    const keyframeRoleIndex = contextSegments ? 13 : 9;
    const refImageSizeIndex = contextSegments ? 14 : 10;
    const referenceMentionModeIndex = contextSegments ? 15 : 11;
    const promptOptimizerSceneGuideIndex = contextSegments ? 17 : 13;
    const contextOptimizerModeIndex = contextSegments ? 18 : -1;
    const contextOptimizerConcurrencyIndex = contextSegments ? 19 : -1;
    const normalized = {
        mode: Object.prototype.hasOwnProperty.call(OPTION_DEFS.mode, canonicalOption("mode", values[modeIndex]))
            ? canonicalOption("mode", values[modeIndex]) : defaults.mode,
        audio_mode: Object.prototype.hasOwnProperty.call(OPTION_DEFS.audio_mode, canonicalOption("audio_mode", values[audioModeIndex]))
            ? canonicalOption("audio_mode", values[audioModeIndex]) : CONTEXT_AUDIO_GENERATED,
        prompt: typeof values[promptIndex] === "string" ? values[promptIndex] : defaults.prompt,
        resolution: Object.prototype.hasOwnProperty.call(OPTION_DEFS.resolution, canonicalOption("resolution", values[resolutionIndex]))
            ? canonicalOption("resolution", values[resolutionIndex]) : defaults.resolution,
        aspect_ratio: Object.prototype.hasOwnProperty.call(OPTION_DEFS.aspect_ratio, canonicalOption("aspect_ratio", values[aspectRatioIndex]))
            ? canonicalOption("aspect_ratio", values[aspectRatioIndex]) : defaults.aspect_ratio,
        width: Number.isFinite(Number(values[widthIndex])) ? Number(values[widthIndex]) : defaults.width,
        height: Number.isFinite(Number(values[heightIndex])) ? Number(values[heightIndex]) : defaults.height,
        seconds: Number.isFinite(Number(values[secondsIndex]))
            ? Math.min(contextSegments ? MAX_SECONDS * SEGMENT_MAX_COUNT : MAX_SECONDS, Math.max(MIN_SECONDS, Number(values[secondsIndex])))
            : defaults.seconds,
        advanced: asBoolean(values[advancedIndex], defaults.advanced),
        fps: Number.isFinite(Number(values[fpsIndex])) ? Number(values[fpsIndex]) : defaults.fps,
        keyframe_role: Object.prototype.hasOwnProperty.call(OPTION_DEFS.keyframe_role, canonicalOption("keyframe_role", values[keyframeRoleIndex]))
            ? canonicalOption("keyframe_role", values[keyframeRoleIndex]) : defaults.keyframe_role,
        ref_image_size: Object.prototype.hasOwnProperty.call(OPTION_DEFS.ref_image_size, canonicalOption("ref_image_size", values[refImageSizeIndex]))
            ? canonicalOption("ref_image_size", values[refImageSizeIndex]) : defaults.ref_image_size,
        reference_mention_mode: Object.prototype.hasOwnProperty.call(OPTION_DEFS.reference_mention_mode, canonicalOption("reference_mention_mode", values[referenceMentionModeIndex]))
            ? canonicalOption("reference_mention_mode", values[referenceMentionModeIndex]) : defaults.reference_mention_mode,
        continuity_mode: Object.prototype.hasOwnProperty.call(OPTION_DEFS.continuity_mode, canonicalOption("continuity_mode", values[continuityModeIndex]))
            ? canonicalOption("continuity_mode", values[continuityModeIndex]) : CONTINUITY_LATENT,
        prompt_optimizer_settings: false,
        prompt_optimizer_scene_guide: canonicalPromptGuide(values[promptOptimizerSceneGuideIndex] || defaults.prompt_optimizer_scene_guide),
        context_prompt_optimizer_mode: canonicalOption(
            "context_prompt_optimizer_mode",
            values[contextOptimizerModeIndex] || "whole_sequence",
        ),
        context_prompt_optimizer_concurrency: Math.max(
            1,
            Math.min(20, Number(values[contextOptimizerConcurrencyIndex]) || 3),
        ),
    };
    const segmentSeconds = contextSegments && typeof values[segmentSecondsIndex] === "string"
        ? values[segmentSecondsIndex] : "";
    const contextGrid = contextSegments && AV_CONTINUITY_MODES.has(normalized.continuity_mode)
        ? AV_CONTEXT_FRAME_GRID : GUIDE_CONTEXT_FRAME_GRID;
    const contextLength = contextSegments && Number.isFinite(Number(values[contextLengthIndex]))
        ? contextGrid.reduce((best, candidate) => Math.abs(candidate - Number(values[contextLengthIndex])) < Math.abs(best - Number(values[contextLengthIndex])) ? candidate : best, contextGrid[0])
        : contextGrid[0];
    for (const name of names) setConfiguredWidgetValue(node, name, normalized[name]);
    if (contextSegments) {
        setConfiguredWidgetValue(node, "audio_mode", normalized.audio_mode);
        setConfiguredWidgetValue(node, "segment_seconds", segmentSeconds);
        setConfiguredWidgetValue(node, "context_length", contextLength);
        setConfiguredWidgetValue(node, "continuity_mode", normalized.continuity_mode);
        setConfiguredWidgetValue(node, "context_prompt_optimizer_mode", normalized.context_prompt_optimizer_mode);
        setConfiguredWidgetValue(node, "context_prompt_optimizer_concurrency", normalized.context_prompt_optimizer_concurrency);
        info.widgets_values = [
            normalized.mode,
            normalized.audio_mode,
            normalized.prompt,
            normalized.resolution,
            normalized.aspect_ratio,
            normalized.width,
            normalized.height,
            normalized.seconds,
            segmentSeconds,
            contextLength,
            normalized.continuity_mode,
            normalized.advanced,
            normalized.fps,
            normalized.keyframe_role,
            normalized.ref_image_size,
            normalized.reference_mention_mode,
            normalized.prompt_optimizer_settings,
            normalized.prompt_optimizer_scene_guide,
            normalized.context_prompt_optimizer_mode,
            normalized.context_prompt_optimizer_concurrency,
        ];
    } else {
        info.widgets_values = names.map((name) => normalized[name]);
    }
}

function installNode(nodeType, nodeData) {
    if (![NODE_CLASS, IMAGE_CLASS, CONTEXT_SEGMENTS_CLASS, SELECTED_VIDEO_CONTEXT_CLASS].includes(nodeData?.name)) return;
    // Strip the virtual-wire transport fields from every frontend definition
    // before a node instance can be constructed. Execution still receives
    // them through the prompt patch and the Python INPUT_TYPES declaration.
    pruneTransportInputs(nodeData);
    if (nodeType?.nodeData && nodeType.nodeData !== nodeData) pruneTransportInputs(nodeType.nodeData);
    if (nodeType?.prototype?.constructor?.nodeData && nodeType.prototype.constructor.nodeData !== nodeData) {
        pruneTransportInputs(nodeType.prototype.constructor.nodeData);
    }
    const installedMarker = nodeData?.name === IMAGE_CLASS
        ? "__h3EasyImageInstalled"
        : nodeData?.name === CONTEXT_SEGMENTS_CLASS
        ? "__h3ContextSegmentsNodeInstalled"
        : nodeData?.name === SELECTED_VIDEO_CONTEXT_CLASS
            ? "__h3SelectedVideoContextNodeInstalled"
            : "__h3EasyNodeInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3Easy() {
        const result = originalCreated?.apply(this, arguments);
        this.properties ||= {};
        ensureLinks(this);
        normalizeLinks(this);
        pruneTransportInputsFromNode(this, { force: true });
        normalizeLinks(this);
        localizeNodeInstance(this);
        bindPromptOptimizerWidgetCallbacks(this);
        syncModeWidgets(this);
        patchCanvas();
        installQuickCreateCapture(app.canvas);
        installPromptEditorSoon(this);
        const modeWidget = getWidget(this, "mode");
        if (modeWidget) {
            const originalCallback = modeWidget.callback;
            modeWidget.callback = (value) => {
                originalCallback?.call(modeWidget, value);
                pruneLinksForMode(this);
                syncModeWidgets(this);
                syncEditorMode(this);
                renderEditorFromNode(this);
                requestMentionPreviewRefresh();
                repairNodeLayout(this);
                this.setDirtyCanvas?.(true, true);
            };
        }
        const audioModeWidget = getWidget(this, "audio_mode");
        if (audioModeWidget && !audioModeWidget.__h3ConditionalCallbackBound) {
            audioModeWidget.__h3ConditionalCallbackBound = true;
            const originalCallback = audioModeWidget.callback;
            audioModeWidget.callback = (value) => {
                originalCallback?.call(audioModeWidget, value);
                syncModeWidgets(this);
                this.setDirtyCanvas?.(true, true);
            };
        }
        const continuityWidget = getWidget(this, "continuity_mode");
        if (continuityWidget && !continuityWidget.__h3ConditionalCallbackBound) {
            continuityWidget.__h3ConditionalCallbackBound = true;
            const originalCallback = continuityWidget.callback;
            continuityWidget.callback = (value) => {
                originalCallback?.call(continuityWidget, value);
                syncModeWidgets(this);
                repairNodeLayout(this);
                this.setDirtyCanvas?.(true, true);
            };
        }
        const selectedSegmentModeWidget = getWidget(this, "segment_mode");
        if (selectedSegmentModeWidget && !selectedSegmentModeWidget.__h3ConditionalCallbackBound) {
            selectedSegmentModeWidget.__h3ConditionalCallbackBound = true;
            const originalCallback = selectedSegmentModeWidget.callback;
            selectedSegmentModeWidget.callback = (value) => {
                originalCallback?.call(selectedSegmentModeWidget, value);
                syncModeWidgets(this);
                repairNodeLayout(this);
                this.setDirtyCanvas?.(true, true);
                app.graph?.change?.();
            };
        }
        const resolutionWidget = getWidget(this, "resolution");
        if (resolutionWidget && !resolutionWidget.__h3ConditionalCallbackBound) {
            resolutionWidget.__h3ConditionalCallbackBound = true;
            const originalCallback = resolutionWidget.callback;
            resolutionWidget.callback = (value) => {
                originalCallback?.call(resolutionWidget, value);
                syncModeWidgets(this);
                repairNodeLayout(this);
                this.setDirtyCanvas?.(true, true);
            };
        }
        const advancedWidget = getWidget(this, "advanced");
        if (advancedWidget && !advancedWidget.__h3ConditionalCallbackBound) {
            advancedWidget.__h3ConditionalCallbackBound = true;
            const originalCallback = advancedWidget.callback;
            advancedWidget.callback = (value) => {
                originalCallback?.call(advancedWidget, value);
                syncModeWidgets(this);
                repairNodeLayout(this);
                this.setDirtyCanvas?.(true, true);
            };
        }
        const referenceMentionWidget = getWidget(this, "reference_mention_mode");
        if (referenceMentionWidget && !referenceMentionWidget.__h3ConditionalCallbackBound) {
            referenceMentionWidget.__h3ConditionalCallbackBound = true;
            const originalCallback = referenceMentionWidget.callback;
            referenceMentionWidget.callback = (value) => {
                originalCallback?.call(referenceMentionWidget, value);
                syncModeWidgets(this);
                renderEditorFromNode(this);
                requestMentionPreviewRefresh();
                repairNodeLayout(this);
                this.setDirtyCanvas?.(true, true);
            };
        }
        const secondsWidget = getWidget(this, "seconds");
        if (secondsWidget && !secondsWidget.__h3SecondsSnapBound) {
            secondsWidget.__h3SecondsSnapBound = true;
            // The backend quantizes durations to a 17k(+5) frame grid, so a
            // 1-decimal step can never express the real length. Allow 3
            // decimals and snap the stored value onto the grid. Snapping uses
            // the node's current fps so it stays idempotent at any rate.
            secondsWidget.options ||= {};
            secondsWidget.options.step = 0.001;
            secondsWidget.options.precision = 3;
            const originalSecondsCallback = secondsWidget.callback;
            secondsWidget.callback = (value) => {
                originalSecondsCallback?.call(secondsWidget, value);
                if (secondsWidget.__h3SecondsSnapping) return;
                secondsWidget.__h3SecondsSnapping = true;
                try {
                    const snapped = h3SnappedSeconds(value, { fps: nodeFpsValue(this) });
                    if (Number.isFinite(snapped) && snapped !== Number(value)) {
                        secondsWidget.value = snapped;
                        if (secondsWidget._state) secondsWidget._state.value = snapped;
                    }
                    syncSecondsWidgetLabel(this);
                } finally {
                    secondsWidget.__h3SecondsSnapping = false;
                }
                repairNodeLayout(this);
            };
            syncSecondsWidgetLabel(this);
        }
        const fpsWidget = getWidget(this, "fps");
        if (fpsWidget && !fpsWidget.__h3FpsLabelBound) {
            fpsWidget.__h3FpsLabelBound = true;
            const originalFpsCallback = fpsWidget.callback;
            fpsWidget.callback = (value) => {
                originalFpsCallback?.call(fpsWidget, value);
                // A rate change re-anchors the snap on the user's seconds
                // (8s 24->30fps: 192 -> 243 frames -> stored 8.1s), so both
                // the main seconds row and the per-segment spec re-snap.
                const fps = nodeFpsValue(this);
                const secondsWidget = getWidget(this, "seconds");
                if (secondsWidget && !isSegmentMode(this)) {
                    const snapped = h3SnappedSeconds(secondsWidget.value, { fps });
                    if (Number.isFinite(snapped) && snapped !== Number(secondsWidget.value)) {
                        secondsWidget.value = snapped;
                        if (secondsWidget._state) secondsWidget._state.value = snapped;
                    }
                    syncSecondsWidgetLabel(this);
                }
                if (isSegmentMode(this)) {
                    const segmentSeconds = getWidget(this, "segment_seconds");
                    if (segmentSeconds) {
                        const snapped = h3SnapSegmentSecondsSpec(String(segmentSeconds.value || ""), { fps });
                        if (snapped != null) {
                            segmentSeconds.value = snapped;
                            if (segmentSeconds._state) segmentSeconds._state.value = snapped;
                        }
                    }
                    syncSegmentSummary(this);
                }
                syncFpsWidgetLabel(this);
                repairNodeLayout(this);
            };
            syncFpsWidgetLabel(this);
        }
        return result;
    };

    const originalConnectInput = nodeType.prototype.onConnectInput;
    nodeType.prototype.onConnectInput = function onConnectInputH3Easy(inputIndex, type, output, originNode, originSlot) {
        if (rejectsMixedMediaConnection(this, inputIndex, output, originNode, originSlot)) return false;
        return originalConnectInput?.apply(this, arguments);
    };

    const originalExecuted = nodeType.prototype.onExecuted;
    nodeType.prototype.onExecuted = function onExecutedH3Easy(message) {
        const result = originalExecuted?.apply(this, arguments);
        applyRuntimePromptOptimization(this, message);
        return result;
    };

    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3Easy(graph) {
        const result = originalAdded?.apply(this, arguments);
        this.properties ||= {};
        ensureLinks(this);
        normalizeLinks(this);
        pruneTransportInputsFromNode(this, { force: true });
        normalizeLinks(this);
        localizeNodeInstance(this);
        bindPromptOptimizerWidgetCallbacks(this);
        // A workflow-tab activation is a restore operation. Its serialized or
        // previously stable size is already authoritative, so reapplying the
        // same widget visibility must not add/subtract rows again.
        syncModeWidgets(this, { adjustHeight: false });
        // localizeNodeInstance resets the seconds label; re-apply the
        // frame-grid hint so it survives tab switches.
        syncSecondsWidgetLabel(this);
        syncFpsWidgetLabel(this);
        repairNodeLayout(this);
        return result;
    };

    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3Easy(info) {
        const configuredSize = Array.isArray(info?.size) && info.size.length >= 2
            ? [Number(info.size[0]), Number(info.size[1])]
            : null;
        const result = originalConfigure?.apply(this, arguments);
        if (configuredSize && configuredSize.every(Number.isFinite)) {
            // Adding/replacing the DOM prompt editor may make ComfyUI expand
            // the node to its calculated minimum. Restore the exact workflow
            // size after the editor is mounted instead of accumulating that
            // minimum every time the workflow tab is activated.
            this.__h3EditorStableSize = configuredSize;
        }
        if (info?.properties?.[PROMPT_DOC_PROP]) {
            this.properties ||= {};
            this.properties[PROMPT_DOC_PROP] = info.properties[PROMPT_DOC_PROP];
        }
        if (info?.properties?.[PROMPT_VIEW_PROP]) {
            this.properties ||= {};
            this.properties[PROMPT_VIEW_PROP] = info.properties[PROMPT_VIEW_PROP];
        }
        if (info?.properties?.[PROMPT_AUTO_MARKER_PROP]) {
            this.properties ||= {};
            this.properties[PROMPT_AUTO_MARKER_PROP] = info.properties[PROMPT_AUTO_MARKER_PROP];
        }
        if (info?.properties?.[PROMPT_SLOTS_PROP]) {
            this.properties ||= {};
            this.properties[PROMPT_SLOTS_PROP] = info.properties[PROMPT_SLOTS_PROP];
        }
        if (info?.properties?.[PROMPT_ACTIVE_SLOT_PROP] != null) {
            this.properties ||= {};
            this.properties[PROMPT_ACTIVE_SLOT_PROP] = info.properties[PROMPT_ACTIVE_SLOT_PROP];
        }
        if (info?.properties?.[PROMPT_SOURCE_PROP]) {
            this.properties ||= {};
            this.properties[PROMPT_SOURCE_PROP] = info.properties[PROMPT_SOURCE_PROP];
        }
        if (info?.properties?.[PROMPT_OPTIMIZED_DOC_PROP]) {
            this.properties ||= {};
            this.properties[PROMPT_OPTIMIZED_DOC_PROP] = info.properties[PROMPT_OPTIMIZED_DOC_PROP];
        }
        migrateLegacyPromptSlots(this);
        repairConfiguredWidgetValues(this, info);
        snapSecondsWidgetsOnConfigure(this);
        normalizeLinks(this);
        pruneTransportInputsFromNode(this, { force: true });
        normalizeLinks(this);
        reindexNativeInputLinks(this);
        scheduleNativeInputLinkReindex(this);
        localizeNodeInstance(this);
        bindPromptOptimizerWidgetCallbacks(this);
        syncModeWidgets(this, { adjustHeight: false });
        // localizeNodeInstance resets the seconds label; re-apply the
        // frame-grid hint so it also survives workflow loads / page reloads.
        syncSecondsWidgetLabel(this);
        syncFpsWidgetLabel(this);
        renderEditorFromNode(this);
        resetPromptHistory(this);
        syncEditorMode(this);
        syncPromptSourceButton(this);
        syncSlotNameButton(this);
        requestMentionPreviewRefresh();
        installPromptEditorSoon(this);
        if (this.__h3Editor && restorePromptEditorStableSize(this)) repairNodeLayout(this);
        repairNodeLayout(this);
        const mediaInputIndex = getMediaInputIndex(this);
        if (mediaInputIndex >= 0 && this.inputs?.[mediaInputIndex]?.link != null) {
            enforceMediaInputExclusivity(this);
            scheduleNativeMediaConnectionConversion(this, mediaInputIndex);
        }
        return result;
    };

    const originalConnectionsChange = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function onConnectionsChangeH3Easy(type, index, connected, linkInfo) {
        const result = originalConnectionsChange?.apply(this, arguments);
        const inputIndex = Number(index);
        const input = this.inputs?.[Number.isFinite(inputIndex) ? inputIndex : -1];
        if (String(input?.name || "") === "prompt") {
            syncPromptExternalConnectionState(this);
            globalThis.requestAnimationFrame?.(() => syncPromptExternalConnectionState(this));
        }
        if (!this.__h3VirtualWireClearing && /^media(?:_\d+)?$/i.test(String(input?.name || ""))) {
            if (connected) {
                enforceMediaInputExclusivity(this);
                scheduleNativeMediaConnectionConversion(this, inputIndex, linkInfo);
            }
            requestMentionPreviewRefresh();
        }
        return result;
    };

    const originalSerialize = nodeType.prototype.onSerialize;
    nodeType.prototype.onSerialize = function onSerializeH3Easy(info) {
        if (this.__h3Editor) syncPromptFromEditor(this, false);
        const result = originalSerialize?.apply(this, arguments);
        syncLegacyPromptMirror(this);
        if (info && this.properties?.[PROMPT_SLOTS_PROP]) {
            info.properties ||= {};
            info.properties[PROMPT_SLOTS_PROP] = this.properties[PROMPT_SLOTS_PROP];
        }
        if (info && this.properties?.[PROMPT_ACTIVE_SLOT_PROP] != null) {
            info.properties ||= {};
            info.properties[PROMPT_ACTIVE_SLOT_PROP] = this.properties[PROMPT_ACTIVE_SLOT_PROP];
        }
        if (info && this.properties?.[PROMPT_SOURCE_PROP]) {
            info.properties ||= {};
            info.properties[PROMPT_SOURCE_PROP] = this.properties[PROMPT_SOURCE_PROP];
        }
        if (info && this.properties?.[PROMPT_DOC_PROP]) {
            info.properties ||= {};
            // Saved workflow data must not contain reactive Vue proxies.
            info.properties[PROMPT_DOC_PROP] = JSON.parse(JSON.stringify(this.properties[PROMPT_DOC_PROP]));
        }
        if (info && this.properties?.[PROMPT_VIEW_PROP]) {
            info.properties ||= {};
            info.properties[PROMPT_VIEW_PROP] = this.properties[PROMPT_VIEW_PROP];
        }
        if (info && this.properties?.[PROMPT_AUTO_MARKER_PROP]) {
            info.properties ||= {};
            info.properties[PROMPT_AUTO_MARKER_PROP] = JSON.parse(JSON.stringify(this.properties[PROMPT_AUTO_MARKER_PROP]));
        }
        return result;
    };

    const originalDraw = nodeType.prototype.onDrawForeground;
    nodeType.prototype.onDrawForeground = function onDrawForegroundH3Easy(ctx) {
        const result = originalDraw?.apply(this, arguments);
        if (!this.__h3Editor && !this.__h3PromptInstallPending && !this.__h3PromptInstallRetry) installPromptEditorSoon(this);
        return result;
    };

    const originalRemoved = nodeType.prototype.onRemoved;
    nodeType.prototype.onRemoved = function onRemovedH3Easy() {
        if (Array.isArray(this.size) && this.size.length >= 2) this.__h3EditorStableSize = [...this.size];
        cancelPromptOptimization(this);
        clearPromptOptimizerStatusTimers(this);
        closeMentionMenu(this);
        if (this.__h3PromptInstallRetry) clearTimeout(this.__h3PromptInstallRetry);
        this.__h3PromptInstallRetry = null;
        this.__h3PromptInstallPending = false;
        this.__h3PromptInstallAttempts = 0;
        this.__h3PromptInstallNextAt = 0;
        this.__h3EditorWrap?.remove?.();
        this.__h3Editor = null;
        this.__h3EditorWrap = null;
        this.__h3PromptEditorTools = null;
        this.__h3PromptSlotSwitch = null;
        this.__h3PromptSourceSwitch = null;
        this.__h3PromptSlotNameGroup = null;
        this.__h3PromptViewButton = null;
        this.__h3RawPromptNeedsSync = false;
        this.__h3PromptOptimizerStatus = null;
        this.__h3PromptOptimizerStatusText = null;
        removePromptEditorWidgets(this);
        this.__h3DomWidget = null;
        return originalRemoved?.apply(this, arguments);
    };
}

function installLoaderNode(nodeType, nodeData) {
    if (![LOADER_CLASS, IMAGE_LOADER_CLASS].includes(nodeData?.name)) return;
    const installedMarker = nodeData.name === IMAGE_LOADER_CLASS ? "__h3EasyImageLoaderInstalled" : "__h3EasyLoaderInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3Loader() {
        const result = originalCreated?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3Loader(info) {
        const result = originalConfigure?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
}

function installAdapterNode(nodeType, nodeData) {
    if (![ADAPTER_CLASS, IMAGE_ADAPTER_CLASS].includes(nodeData?.name)) return;
    const installedMarker = nodeData.name === IMAGE_ADAPTER_CLASS ? "__h3EasyImageAdapterInstalled" : "__h3EasyAdapterInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3Adapter() {
        const result = originalCreated?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3Adapter(info) {
        const result = originalConfigure?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
}

function installOutputNode(nodeType, nodeData) {
    if (![OUTPUT_CLASS, IMAGE_OUTPUT_CLASS].includes(nodeData?.name)) return;
    const installedMarker = nodeData.name === IMAGE_OUTPUT_CLASS ? "__h3EasyImageOutputInstalled" : "__h3EasyOutputInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3Output() {
        const result = originalCreated?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3Output(info) {
        const result = originalConfigure?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
}

function installSegmentRefineNode(nodeType, nodeData) {
    // Both second-pass nodes share the same widget wiring; only the option set
    // and the upscaler network differ, so one installer serves both.
    const is2D = nodeData?.name === SEGMENT_REFINE_2D_CLASS;
    if (!is2D && nodeData?.name !== SEGMENT_REFINE_CLASS) return;
    const installedMarker = is2D ? "__h3SegmentRefine2DInstalled" : "__h3SegmentRefineInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;

    const setup = (node, adjustHeight = true) => {
        if (!node) return;
        localizeNodeInstance(node);
        const mode = getWidget(node, "refine_mode");
        if (mode && !mode.__h3RefineModeBound) {
            mode.__h3RefineModeBound = true;
            const originalCallback = mode.callback;
            mode.callback = (value) => {
                originalCallback?.call(mode, value);
                syncSegmentRefineWidgets(node);
                node.setDirtyCanvas?.(true, true);
            };
        }
        const execution = getWidget(node, "refine_execution");
        if (execution && !execution.__h3RefineExecutionBound) {
            execution.__h3RefineExecutionBound = true;
            const originalCallback = execution.callback;
            execution.callback = (value) => {
                originalCallback?.call(execution, value);
                syncSegmentRefineWidgets(node);
                node.setDirtyCanvas?.(true, true);
            };
        }
        // The 2D node's sizing combo gates which target rows are meaningful.
        const sizing = getWidget(node, "latent_upscale_sizing");
        if (sizing && !sizing.__h3RefineSizingBound) {
            sizing.__h3RefineSizingBound = true;
            const originalCallback = sizing.callback;
            sizing.callback = (value) => {
                originalCallback?.call(sizing, value);
                syncSegmentRefineWidgets(node);
                node.setDirtyCanvas?.(true, true);
            };
        }
        syncSegmentRefineWidgets(node, { adjustHeight });
    };

    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3SegmentRefine() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3SegmentRefine(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this, false);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3SegmentRefine(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this, false);
        return result;
    };
}

function installSegmentStepNode(nodeType, nodeData) {
    if (nodeData?.name !== SEGMENT_STEP_CLASS) return;
    const installedMarker = "__h3SegmentStepInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;

    const setup = (node) => {
        if (!node) return;
        localizeNodeInstance(node);
    };

    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3SegmentStep() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3SegmentStep(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3SegmentStep(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this);
        return result;
    };
}

function installSegmentSampleSetupNode(nodeType, nodeData) {
    if (nodeData?.name !== SEGMENT_SAMPLE_SETUP_CLASS) return;
    const installedMarker = "__h3SegmentSampleSetupInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;
    const setup = (node) => {
        if (!node) return;
        localizeNodeInstance(node);
    };
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3SegmentSampleSetup() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3SegmentSampleSetup(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3SegmentSampleSetup(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this);
        return result;
    };
}

function installSegmentCollectNode(nodeType, nodeData) {
    if (nodeData?.name !== SEGMENT_COLLECT_CLASS) return;
    const installedMarker = "__h3SegmentCollectInstalled";
    if (nodeType.prototype[installedMarker]) return;
    nodeType.prototype[installedMarker] = true;

    const setup = (node) => {
        if (!node) return;
        localizeNodeInstance(node);
    };
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3SegmentCollect() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3SegmentCollect(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3SegmentCollect(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalConnectionsChange = nodeType.prototype.onConnectionsChange;
    nodeType.prototype.onConnectionsChange = function onConnectionsChangeH3SegmentCollect() {
        const result = originalConnectionsChange?.apply(this, arguments);
        localizeNodeInstance(this);
        return result;
    };
}

function mediaLoaderReadState(node) {
    const state = mediaLoaderState(node);
    return {
        images: [...state.images],
        audios: [...state.audios],
        videos: [...state.videos],
        disabled: Object.fromEntries(MEDIA_LOADER_GROUPS.map((group) => [group.key, [...state.disabled[group.key]]])),
    };
}

// ---------------------------------------------------------------------------
// 获取预览 (manual only)
// ---------------------------------------------------------------------------
// A wired card has nothing to point at until something writes a file. For each
// wired item without a usable asset, ask its downstream preview/save node to run
// — every such node under this loader goes into ONE queue item, because
// capturePreviewOutputs submits a single /prompt with the whole target list.
async function mediaLoaderFetchPreviews(node) {
    if (!isMediaLoaderAdvanced(node)) return false;
    const button = node.__h3MediaLoaderFetchPreview;
    if (node.__h3MediaLoaderPreviewTask) return node.__h3MediaLoaderPreviewTask;

    const task = (async () => {
        if (button) {
            button.disabled = true;
            button.textContent = TEXT.mediaLoaderFetchingPreview;
        }
        try {
            const targets = [];
            const ordered = mediaLoaderReadOrder(node);
            for (const group of MEDIA_LOADER_GROUPS) {
                for (const item of ordered[group.type] || []) {
                    if (item.kind !== "wired") continue;
                    const source = mediaLoaderWiredSource(item);
                    if (!source) continue;
                    // Already previewable (direct loader, or a previous run) —
                    // no reason to queue anything for it.
                    if (mediaLoaderWiredAsset(item)?.filename) continue;
                    for (const target of previewOutputTargets(source, Number(item.sourceSlot) || 0)) {
                        if (!targets.includes(target)) targets.push(target);
                    }
                }
            }
            if (!targets.length) {
                globalThis.alert?.(TEXT.mediaLoaderNoPreviewSource);
                return false;
            }
            const captured = await capturePreviewOutputs(node, targets);
            if (captured) mediaLoaderRender(node);
            return captured;
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = TEXT.mediaLoaderFetchPreview;
            }
        }
    })();
    node.__h3MediaLoaderPreviewTask = task;
    try {
        return await task;
    } finally {
        node.__h3MediaLoaderPreviewTask = null;
    }
}

function mediaLoaderWriteState(node, state) {
    const unique = (values) => [...new Set((Array.isArray(values) ? values : []).map((value) => String(value || "").trim()).filter(Boolean))];
    const value = JSON.stringify(Object.fromEntries(MEDIA_LOADER_GROUPS.map((group) => [
        group.key, unique(state[group.key]).map((filename) => state.disabled?.[group.key]?.includes(filename)
            ? { filename, enabled: false } : { filename }),
    ])));
    const widget = getWidget(node, "media_state");
    if (!widget) return;
    widget.value = value;
    if (widget._state) widget._state.value = value;
    node.properties ||= {};
    node.properties.media_loader_state = value;
    mediaLoaderNotifyStateChanged(node);
}

// Shared tail for every library mutation: whoever consumes this loader must
// forget a remembered pre-optimization prompt, then the canvas refreshes.
function mediaLoaderNotifyStateChanged(node) {
    for (const target of app.graph?._nodes || []) {
        if (!isTarget(target)) continue;
        const native = getNativeMediaBridgeLink(target);
        if (Number(native?.source_id) !== Number(node.id)) continue;
        // A remembered pre-optimization string has no reference identities;
        // regenerate from the current document after the library changes.
        clearAutomaticPromptMarker(target);
    }
    node.setDirtyCanvas?.(true, true);
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
    requestMentionPreviewRefresh();
}

function mediaLoaderHideStateWidget(widget) {
    if (!widget) return;
    if (!widget.__h3MediaLoaderHidden) {
        widget.__h3MediaLoaderHidden = true;
        widget.__h3MediaLoaderType = widget.type;
        widget.__h3MediaLoaderComputeSize = widget.computeSize;
    }
    widget.hidden = true;
    widget.type = "hidden";
    widget.computeSize = () => [0, -4];
    setWidgetOption(widget, "hidden", true);
    setWidgetOption(widget, "canvasOnly", true);
}

function formatMediaDuration(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value < 0) return "";
    const total = Math.max(0, Math.round(value));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = total % 60;
    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
    }
    return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function installEasySamplerNode(nodeType, nodeData) {
    if (nodeData?.name !== EASY_SAMPLER_CLASS) return;
    if (nodeType.prototype.__h3EasySamplerInstalled) return;
    nodeType.prototype.__h3EasySamplerInstalled = true;

    const setup = (node) => {
        if (!node) return;
        localizeNodeInstance(node);
    };
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3EasySampler() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3EasySampler(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3EasySampler(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this);
        return result;
    };
}

function installSelfLiftStrategyNode(nodeType, nodeData) {
    if (nodeData?.name !== SELFLIFT_STRATEGY_CLASS) return;
    if (nodeType.prototype.__h3SelfLiftStrategyInstalled) return;
    nodeType.prototype.__h3SelfLiftStrategyInstalled = true;

    const setup = (node, adjustHeight = true) => {
        if (!node) return;
        localizeNodeInstance(node);
        const advanced = getWidget(node, "advanced");
        if (advanced && !advanced.__h3SelfLiftAdvancedBound) {
            advanced.__h3SelfLiftAdvancedBound = true;
            const originalCallback = advanced.callback;
            advanced.callback = function onSelfLiftAdvancedChanged(value) {
                originalCallback?.apply(this, arguments);
                syncSelfLiftWidgets(node);
                repairNodeLayout(node);
                node.setDirtyCanvas?.(true, true);
            };
        }
        syncSelfLiftWidgets(node, { adjustHeight });
    };

    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3SelfLiftStrategy() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3SelfLiftStrategy(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this, false);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3SelfLiftStrategy(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this, false);
        return result;
    };
}

function promptOptimizerGuideForNode(node) {
    const language = promptGuideLanguage(promptOptimizerSettingsCache.language);
    const configured = promptOptimizerSettingsCache.prompt_guide_by_language?.[language];
    if (configured) return canonicalPromptGuideForLanguage(configured, language);
    return canonicalPromptGuide(getWidgetValue(node, "prompt_optimizer_scene_guide", "none"));
}

function formatAudioDurationLabel(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value < 0) return "";
    const rounded = Math.round(value * 10) / 10;
    const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    return `${text}s`;
}

function mediaLoaderCardTitle(card, filename) {
    const duration = String(card?.__h3MediaLoaderDurationLabel || "").trim();
    return duration ? `${duration}\u00b7${filename}` : filename;
}

function mediaLoaderItemPreviewUrl(item, type) {
    if (item?.kind === "wired") {
        const asset = mediaLoaderWiredAsset(item);
        // Audio cannot be seeded from a URL until the preview exists, and a
        // wired image with no artifact yet simply renders the fallback tile.
        return asset?.filename ? mediaViewUrl(asset) : "";
    }
    return mediaLoaderEntryUrl(item?.filename, type);
}

function mediaLoaderItemPreview(item, type) {
    const thumb = document.createElement("div");
    thumb.className = `h3-media-loader-thumb is-${type}`;
    thumb.setAttribute("aria-hidden", "true");
    const previewUrl = mediaLoaderItemPreviewUrl(item, type);
    if (type === "audio") {
        const wave = document.createElement("span");
        wave.className = "h3-media-loader-audio-wave";
        for (const height of [38, 68, 100, 68, 38]) {
            const bar = document.createElement("i");
            bar.style.setProperty("--h3-audio-bar-height", `${height}%`);
            wave.append(bar);
        }
        const audio = document.createElement("audio");
        audio.className = "h3-media-loader-audio-player";
        audio.preload = "none";
        if (previewUrl) audio.src = previewUrl;
        audio.setAttribute("aria-hidden", "true");
        thumb.__h3MediaLoaderAudio = audio;
        thumb.append(wave, audio);
        if (!previewUrl) {
            // Wired audio has no playable artifact until a preview is fetched.
            thumb.classList.add("is-wired-pending");
            wave.hidden = true;
            const fallback = document.createElement("span");
            fallback.className = "h3-media-loader-preview-fallback";
            fallback.textContent = "Audio";
            thumb.append(fallback);
        }
        return thumb;
    }

    if (!previewUrl) {
        // Nothing to point an <img> at, so do not even create one: an empty src
        // fires an error and would be indistinguishable from a broken file.
        const fallback = document.createElement("span");
        fallback.className = "h3-media-loader-preview-fallback";
        fallback.textContent = type === "video" ? "Video" : "Image";
        thumb.append(fallback);
        return thumb;
    }

    const media = document.createElement(type === "video" ? "video" : "img");
    media.alt = "";
    media.draggable = false;
    media.src = previewUrl;
    if (type === "video") {
        media.muted = true;
        media.playsInline = true;
        media.preload = "metadata";

        const duration = document.createElement("span");
        duration.className = "h3-media-loader-duration";
        duration.setAttribute("aria-hidden", "true");
        duration.hidden = true;
        media.addEventListener("loadedmetadata", () => {
            const label = formatMediaDuration(media.duration);
            if (!label) return;
            duration.textContent = label;
            duration.hidden = false;
        }, { once: true });
        thumb.append(duration);
    }
    media.addEventListener("error", () => {
        thumb.replaceChildren();
        const fallback = document.createElement("span");
        fallback.className = "h3-media-loader-preview-fallback";
        fallback.textContent = type === "video" ? "Video" : "Image";
        thumb.append(fallback);
    }, { once: true });
    thumb.append(media);
    return thumb;
}

function mediaLoaderFilenameFromUpload(response) {
    const name = String(response?.name || response?.filename || "").trim();
    if (!name) return "";
    const subfolder = String(response?.subfolder || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
    return subfolder ? `${subfolder}/${name}` : name;
}

function mediaLoaderTypeForFile(file) {
    const mime = String(file?.type || "").toLowerCase();
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("audio/")) return "audio";
    if (mime.startsWith("video/")) return "video";
    const filename = String(file?.name || "").toLowerCase();
    const extension = filename.includes(".") ? filename.slice(filename.lastIndexOf(".") + 1) : "";
    if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "tif", "tiff", "avif", "heic"].includes(extension)) return "image";
    if (["mp3", "wav", "flac", "ogg", "oga", "m4a", "aac", "opus", "wma"].includes(extension)) return "audio";
    if (["mp4", "webm", "mov", "mkv", "avi", "m4v", "mpeg", "mpg", "wmv", "flv"].includes(extension)) return "video";
    return "";
}

async function mediaLoaderUploadOne(file) {
    if (!file) return "";
    const form = new FormData();
    const mime = String(file.type || "").toLowerCase();
    const fallbackExtension = mime.includes("/") ? mime.split("/").pop().replace(/[^a-z0-9]+/g, "") : "";
    const fallbackId = globalThis.crypto?.randomUUID?.().slice(0, 8) || Math.random().toString(36).slice(2, 10);
    const fallbackName = `pasted-media-${Date.now()}-${fallbackId}${fallbackExtension ? `.${fallbackExtension}` : ""}`;
    form.append("image", file, String(file.name || "").trim() || fallbackName);
    form.append("type", "input");
    const response = await api.fetchApi("/upload/image", { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || ("HTTP " + response.status));
    const filename = mediaLoaderFilenameFromUpload(data);
    if (!filename) throw new Error("Upload returned no filename");
    return filename;
}

async function mediaLoaderUploadFilesNow(node, fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const state = mediaLoaderReadState(node);
    const pending = new Map(MEDIA_LOADER_GROUPS.map((group) => [group.type, state[group.key].length]));
    const errors = [];
    const uploaded = [];
    let unsupported = 0;
    let skippedFull = 0;
    let changed = false;
    for (const file of files) {
        const type = mediaLoaderTypeForFile(file);
        if (!type) {
            unsupported += 1;
            continue;
        }
        const group = MEDIA_LOADER_GROUPS.find((entry) => entry.type === type);
        if (!group) {
            unsupported += 1;
            continue;
        }
        if (Number.isFinite(group.max) && (pending.get(type) || 0) >= group.max) {
            skippedFull += 1;
            continue;
        }
        try {
            const filename = await mediaLoaderUploadOne(file);
            if (!state[group.key].includes(filename)) {
                state[group.key].push(filename);
                uploaded.push({ key: group.key, filename });
                pending.set(type, (pending.get(type) || 0) + 1);
                changed = true;
            }
        } catch (error) {
            errors.push(String(file.name || type) + ": " + (error?.message || error));
        }
    }
    if (changed) {
        // Keep any enable/disable, swap or delete made while uploads awaited
        // the server; merge new files into the latest library state only.
        const latest = mediaLoaderReadState(node);
        for (const { key, filename } of uploaded) {
            if (!latest[key].includes(filename)) latest[key].push(filename);
        }
        mediaLoaderWriteState(node, latest);
        if (isMediaLoaderAdvanced(node)) {
            // The advanced loader reads its order property first, so new files
            // must be appended there or they never show up on the panel.
            const order = mediaLoaderReadOrder(node);
            for (const { key, filename } of uploaded) {
                const group = MEDIA_LOADER_GROUPS.find((entry) => entry.key === key);
                if (!group) continue;
                const items = order[group.type];
                if (items.some((item) => item.kind === "file" && item.filename === filename)) continue;
                items.push({ kind: "file", filename, type: group.type, enabled: true });
            }
            mediaLoaderWriteOrder(node, order);
        }
        mediaLoaderRender(node);
    }
    const notices = [];
    if (unsupported) notices.push(TEXT.mediaLoaderUnsupported + " (" + unsupported + ")");
    if (skippedFull) notices.push(TEXT.mediaLoaderLimit + " (" + skippedFull + ")");
    if (errors.length) notices.push(TEXT.mediaLoaderUpload + ": " + errors.join("; "));
    if (notices.length) globalThis.alert?.(notices.join("\n"));
}

function mediaLoaderUploadFiles(node, fileList) {
    const files = Array.from(fileList || []);
    if (!node || !files.length) return Promise.resolve();
    // Clipboard, file-picker, and drag/drop uploads may arrive almost together.
    // Serialize them per node so a later batch cannot overwrite an earlier
    // batch's media_state snapshot while the files are still uploading.
    const previous = node.__h3MediaLoaderUploadQueue || Promise.resolve();
    const queued = Promise.resolve(previous)
        .catch(() => {})
        .then(() => mediaLoaderUploadFilesNow(node, files));
    node.__h3MediaLoaderUploadQueue = queued;
    const clear = () => {
        if (node.__h3MediaLoaderUploadQueue === queued) delete node.__h3MediaLoaderUploadQueue;
    };
    queued.then(clear, clear);
    return queued;
}

async function mediaLoaderUpload(node, input) {
    try {
        await mediaLoaderUploadFiles(node, input?.files || []);
    } finally {
        if (input) input.value = "";
    }
}

function mediaLoaderDataTransferHasFiles(dataTransfer) {
    if (!dataTransfer) return false;
    if (Array.from(dataTransfer.types || []).some((type) => String(type).toLowerCase() === "files")) return true;
    if (Array.from(dataTransfer.items || []).some((item) => item?.kind === "file")) return true;
    return Boolean(dataTransfer.files?.length);
}

function mediaLoaderFilesFromDataTransfer(dataTransfer) {
    const direct = Array.from(dataTransfer?.files || []).filter(Boolean);
    if (direct.length) return direct;
    return Array.from(dataTransfer?.items || [])
        .filter((item) => item?.kind === "file")
        .map((item) => item.getAsFile?.())
        .filter(Boolean);
}

function mediaLoaderClipboardMediaFiles(dataTransfer) {
    return mediaLoaderFilesFromDataTransfer(dataTransfer)
        .filter((file) => Boolean(mediaLoaderTypeForFile(file)));
}

// Every node in the graph that owns a media library (plain or advanced).
function isAnyMediaLoaderNode(node) {
    if (!node) return false;
    if (node.constructor?.prototype?.__h3EasyMediaLoaderInstalled === true) return true;
    if (node.constructor?.prototype?.__h3EasyMediaLoaderAdvancedInstalled === true) return true;
    const candidates = [
        node.comfyClass,
        node.type,
        node.constructor?.comfyClass,
        node.constructor?.type,
        node.constructor?.nodeData?.name,
    ];
    return candidates.some((value) => value != null
        && [MEDIA_LOADER_CLASS, MEDIA_LOADER_ADVANCED_CLASS].includes(String(value)));
}

function mediaLoaderSelectedNode() {
    const canvas = app.canvas;
    const graph = canvas?.graph || app.graph;
    const selected = (graph?._nodes || []).filter((node) => Boolean(
        node?.selected === true
        || node?.is_selected === true
        || canvas?.selectedItems?.has?.(node)
        || canvas?.selected_nodes?.[node?.id]
    ));
    const current = canvas?.current_node;
    if (!selected.length && current?.is_selected) selected.push(current);
    if (selected.length !== 1 || !isAnyMediaLoaderNode(selected[0])) return null;
    return selected[0];
}

function mediaLoaderPasteTargetsEditor(event) {
    const path = typeof event?.composedPath === "function" ? event.composedPath() : [event?.target];
    return path.some((target) => {
        if (!(target instanceof Element)) return false;
        if (target.matches?.("input, textarea, select, [contenteditable], [role='textbox']")) return true;
        return Boolean(target.closest?.("input, textarea, select, [contenteditable], [role='textbox']"));
    });
}

function mediaLoaderOwnsPasteFocus(node, event) {
    const panel = node?.__h3MediaLoaderPanel;
    // Nodes 2.0 focuses the outer node element when its header is selected.
    // That element owns this panel, just as the canvas does in classic mode.
    const nodeElement = panel?.closest?.(".lg-node");
    const canvas = app.canvas?.canvas;
    const owns = (target) => Boolean(
        !target
        || target === document
        || target === document.body
        || target === document.documentElement
        || target === canvas
        || (target instanceof Node && (panel?.contains?.(target) || nodeElement?.contains?.(target)))
    );
    return owns(event?.target) && owns(document.activeElement);
}

function installMediaLoaderClipboardPaste() {
    if (document.__h3MediaLoaderClipboardPasteInstalled) return;
    document.__h3MediaLoaderClipboardPasteInstalled = true;
    document.addEventListener("paste", (event) => {
        if (event.defaultPrevented || event.shiftKey || mediaLoaderPasteTargetsEditor(event)) return;
        const selectedText = String(globalThis.getSelection?.()?.toString?.() || "").trim();
        if (selectedText) return;
        const node = mediaLoaderSelectedNode();
        if (!node || !mediaLoaderOwnsPasteFocus(node, event)) return;
        const files = mediaLoaderClipboardMediaFiles(event.clipboardData);
        if (!files.length) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        mediaLoaderUploadFiles(node, files).catch((error) => console.error("Media Loader clipboard paste failed", error));
    }, true);
}

function installMediaLoaderFileDrop(node, panel) {
    const stopExternalFileEvent = (event) => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    panel.addEventListener("dragenter", (event) => {
        if (!mediaLoaderDataTransferHasFiles(event.dataTransfer)) return;
        mediaLoaderInternalDrag = null;
        stopExternalFileEvent(event);
        panel.classList.add("is-file-drop-target");
    });
    panel.addEventListener("dragover", (event) => {
        if (!mediaLoaderDataTransferHasFiles(event.dataTransfer)) return;
        stopExternalFileEvent(event);
        panel.classList.add("is-file-drop-target");
    });
    panel.addEventListener("dragleave", (event) => {
        if (!panel.classList.contains("is-file-drop-target")) return;
        const related = event.relatedTarget;
        if (related instanceof Node && panel.contains(related)) return;
        panel.classList.remove("is-file-drop-target");
    });
    panel.addEventListener("drop", (event) => {
        if (!mediaLoaderDataTransferHasFiles(event.dataTransfer)) return;
        stopExternalFileEvent(event);
        panel.classList.remove("is-file-drop-target");
        const files = mediaLoaderFilesFromDataTransfer(event.dataTransfer);
        mediaLoaderUploadFiles(node, files).catch((error) => console.error("Media Loader file drop failed", error));
    });
}

function mediaLoaderUpdateCard(card, group, item, index, enabled, activeIndex) {
    const label = mediaLoaderItemLabel(item);
    card.dataset.index = String(index);
    card.dataset.itemKey = mediaLoaderItemKey(item);
    card.dataset.mediaType = group.type;
    card.dataset.kind = item.kind;
    card.dataset.itemLabel = label;
    card.title = mediaLoaderCardTitle(card, label);
    card.__h3MediaLoaderPreview = mediaLoaderPreviewDescriptor(item, group.type);
    card.classList.toggle("is-wired", item.kind === "wired");
    card.classList.toggle("is-disabled", !enabled);
    const tag = card.querySelector(".h3-media-loader-tag");
    tag.hidden = !enabled;
    tag.textContent = enabled ? String(activeIndex) : "";
    const toggle = card.querySelector(".h3-media-loader-toggle");
    toggle.title = enabled ? TEXT.mediaLoaderDisable : TEXT.mediaLoaderEnable;
    toggle.setAttribute("aria-label", toggle.title);
    toggle.setAttribute("aria-pressed", String(enabled));
    const name = card.querySelector(".h3-media-loader-label");
    name.textContent = label.split(/[\\/]/).pop() || label;
    name.title = label;
}

// Binds the play button to whichever <audio> element the card currently owns.
// Called again whenever 获取预览 swaps the thumbnail, so the button keeps
// pointing at the live element instead of a discarded one.
function mediaLoaderBindAudioCard(card, play, audio) {
    if (!card || !play) return;
    const playState = play.querySelector(".h3-media-loader-play-state");
    card.__h3MediaLoaderAudio = audio;
    play.hidden = !audio?.getAttribute("src");
    const syncAudioButton = () => {
        const current = card.__h3MediaLoaderAudio;
        const playing = Boolean(current) && !current.paused && !current.ended;
        if (playState) playState.textContent = playing ? "\u2161" : "";
        play.title = playing ? TEXT.mediaLoaderPause : TEXT.mediaLoaderPlay;
        play.setAttribute("aria-label", play.title);
        card.classList.toggle("is-playing", playing);
    };
    card.__h3MediaLoaderSyncAudioButton = syncAudioButton;
    if (!play.__h3MediaLoaderAudioBound) {
        // Bind the button once and resolve the element per click: the thumbnail
        // (and therefore the <audio>) can be replaced later.
        play.__h3MediaLoaderAudioBound = true;
        play.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            event.stopPropagation();
        });
        play.addEventListener("mousedown", (event) => event.stopPropagation());
        play.addEventListener("click", async (event) => {
            event.preventDefault();
            event.stopPropagation();
            const current = card.__h3MediaLoaderAudio;
            if (!current) return;
            if (!current.paused && !current.ended) {
                current.pause();
                return;
            }
            if (current.ended) current.currentTime = 0;
            if (mediaLoaderActiveAudio && mediaLoaderActiveAudio !== current) {
                mediaLoaderActiveAudio.pause();
            }
            mediaLoaderActiveAudio = current;
            try {
                await current.play();
            } catch (error) {
                if (mediaLoaderActiveAudio === current) mediaLoaderActiveAudio = null;
                card.__h3MediaLoaderSyncAudioButton?.();
                console.warn("Media Loader audio preview could not play", error);
            }
        });
    }
    if (!audio) return;
    audio.__h3MediaLoaderPlayButton = play;
    audio.preload = "metadata";
    const syncAudioDuration = () => {
        const duration = formatAudioDurationLabel(audio.duration);
        if (!duration) return;
        card.__h3MediaLoaderDurationLabel = duration;
        card.title = mediaLoaderCardTitle(card, card.dataset.itemLabel || "");
    };
    audio.addEventListener("loadedmetadata", syncAudioDuration, { once: true });
    if (audio.readyState >= 1) syncAudioDuration();
    audio.addEventListener("play", syncAudioButton);
    audio.addEventListener("pause", () => {
        syncAudioButton();
        if (mediaLoaderActiveAudio === audio) mediaLoaderActiveAudio = null;
    });
    audio.addEventListener("ended", syncAudioButton);
    syncAudioButton();
}

// Solo: enable the clicked item and disable every other item of the same
// media type. The target's prior state does not matter — it always ends up
// enabled and every sibling disabled; the other two type sections are untouched.
function mediaLoaderSoloCard(node, card, group) {
    const index = Number(card?.dataset?.index);
    if (!Number.isInteger(index)) return;
    const items = mediaLoaderReadItems(node, group);
    const target = items[index];
    if (!target) return;
    const targetKey = mediaLoaderItemKey(target);
    const next = items.map((item, itemIndex) => ({
        ...item,
        enabled: itemIndex === index,
    }));
    if (group.type === "audio" && mediaLoaderActiveAudio) {
        const playingCard = [...(card.parentElement?.querySelectorAll(".h3-media-loader-card") || [])]
            .find((entry) => entry.__h3MediaLoaderAudio === mediaLoaderActiveAudio);
        if (playingCard && playingCard.dataset.itemKey !== targetKey) {
            mediaLoaderActiveAudio.pause();
            mediaLoaderActiveAudio = null;
        }
    }
    mediaLoaderWriteItems(node, group, next);
    mediaLoaderRender(node);
}

// Wired media can be disabled but the card itself is the wire: removing it
// disconnects the source.
function mediaLoaderCreateCard(node, group, item) {
    const card = document.createElement("div");
    card.className = `h3-media-loader-card is-${group.type}`;
    card.draggable = true;
    card.tabIndex = 0;
    const preview = mediaLoaderItemPreview(item, group.type);
    card.__h3MediaLoaderThumb = preview;
    card.append(preview);

    if (group.type === "audio") {
        const audio = preview.__h3MediaLoaderAudio;
        const play = document.createElement("button");
        play.type = "button";
        play.className = "h3-media-loader-play";
        const playState = document.createElement("span");
        playState.className = "h3-media-loader-play-state";
        play.append(playState);
        play.title = TEXT.mediaLoaderPlay;
        play.setAttribute("aria-label", TEXT.mediaLoaderPlay);
        card.__h3MediaLoaderAudio = audio;
        card.__h3MediaLoaderPlay = play;
        mediaLoaderBindAudioCard(card, play, audio);
        card.append(play);
    }

    const tag = document.createElement("span");
    tag.className = "h3-media-loader-tag";
    const label = document.createElement("span");
    label.className = "h3-media-loader-label";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "h3-media-loader-remove";
    // The cross is drawn as an SVG (two 45-degree lines on a 12x12 viewBox) so
    // it sits at the geometric centre; the "×" glyph rides the Arial baseline
    // and reads off-centre in Chromium.
    remove.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 3 9 9M9 3 3 9"/></svg>';
    remove.title = TEXT.mediaLoaderRemove;
    remove.setAttribute("aria-label", TEXT.mediaLoaderRemove);
    remove.addEventListener("pointerdown", (event) => event.stopPropagation());
    remove.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (card.__h3MediaLoaderAudio === mediaLoaderActiveAudio) {
            card.__h3MediaLoaderAudio.pause();
            mediaLoaderActiveAudio = null;
        }
        const index = Number(card.dataset.index);
        if (!Number.isInteger(index)) return;
        const current = mediaLoaderReadItems(node, group);
        if (!current[index]) return;
        // The wired card *is* the connection: the native link was consumed when
        // it was dropped, so dropping the item is what disconnects it.
        current.splice(index, 1);
        mediaLoaderWriteItems(node, group, current);
        mediaLoaderRender(node);
    });
    card.append(tag, label, remove);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "h3-media-loader-toggle";
    toggle.draggable = false;
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="h3-media-eye-on"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></g><g class="h3-media-eye-off"><path d="m3 3 18 18M10.6 5.1A13 13 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-3.1 4.1M6.1 6.1A23 23 0 0 0 2 12s3.5 7 10 7a12 12 0 0 0 5.9-1.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/></g></svg>';
    toggle.addEventListener("pointerdown", (event) => { event.preventDefault(); event.stopPropagation(); });
    toggle.addEventListener("mousedown", (event) => event.stopPropagation());
    toggle.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const index = Number(card.dataset.index);
        if (!Number.isInteger(index)) return;
        const current = mediaLoaderReadItems(node, group);
        const item = current[index];
        if (!item) return;
        current[index] = { ...item, enabled: item.enabled === false };
        mediaLoaderWriteItems(node, group, current);
        mediaLoaderRender(node);
    });
    card.append(toggle);

    if (isMediaLoaderAdvanced(node)) {
        const solo = document.createElement("button");
        solo.type = "button";
        solo.className = "h3-media-loader-solo";
        solo.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><circle class="h3-media-loader-solo-core" cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/></svg>';
        solo.title = TEXT.mediaLoaderSolo;
        solo.setAttribute("aria-label", TEXT.mediaLoaderSolo);
        solo.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            event.stopPropagation();
            // preventDefault on pointerdown suppresses mousedown, so :active alone
            // is unreliable; a pressed class keeps the press animation consistent.
            solo.classList.add("is-pressed");
        });
        for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
            solo.addEventListener(type, () => solo.classList.remove("is-pressed"));
        }
        solo.addEventListener("mousedown", (event) => event.stopPropagation());
        solo.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            mediaLoaderSoloCard(node, card, group);
        });
        card.__h3MediaLoaderSolo = solo;
        card.append(solo);
    }

    // Wired marker: a real element (not a ::before glyph) so it can own its own
    // hover state and carry a native tooltip. A pseudo-element inherits the
    // card's hit area and was pointer-events:none, so it could never be hovered
    // on its own; that is the whole point of this marker.
    const wiredMark = document.createElement("span");
    wiredMark.className = "h3-media-loader-wired-mark";
    wiredMark.title = TEXT.mediaLoaderLinkedTitle;
    wiredMark.setAttribute("role", "img");
    wiredMark.setAttribute("aria-label", TEXT.mediaLoaderLinkedTitle);
    // Grabbing the glyph (it hangs over the card edge) must not start a drag.
    wiredMark.addEventListener("pointerdown", (event) => event.stopPropagation());
    wiredMark.addEventListener("mousedown", (event) => event.stopPropagation());
    card.__h3MediaLoaderWiredMark = wiredMark;
    card.append(wiredMark);

    card.addEventListener("dragstart", (event) => {
        mediaLoaderInternalDrag = { node, groupType: group.type, card };
        event.dataTransfer?.setData(MEDIA_LOADER_INTERNAL_DRAG_TYPE, group.type);
        event.dataTransfer?.setData("text/plain", String(card.dataset.index));
        if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
        card.classList.add("is-dragging");
    });
    card.addEventListener("dragend", () => {
        if (mediaLoaderInternalDrag?.card === card) mediaLoaderInternalDrag = null;
        card.classList.remove("is-dragging");
        card.parentElement?.querySelectorAll(".is-drop-target").forEach((item) => item.classList.remove("is-drop-target"));
    });
    card.addEventListener("dragover", (event) => {
        if (mediaLoaderDataTransferHasFiles(event.dataTransfer)) return;
        const drag = mediaLoaderInternalDrag;
        if (!drag || drag.node !== node || drag.groupType !== group.type) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        card.classList.add("is-drop-target");
    });
    card.addEventListener("dragleave", () => card.classList.remove("is-drop-target"));
    card.addEventListener("drop", (event) => {
        if (mediaLoaderDataTransferHasFiles(event.dataTransfer)) return;
        const drag = mediaLoaderInternalDrag;
        if (!drag || drag.node !== node || drag.groupType !== group.type) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        card.classList.remove("is-drop-target");
        const from = Number(drag.card?.dataset?.index);
        const index = Number(card.dataset.index);
        mediaLoaderInternalDrag = null;
        if (!Number.isInteger(from) || !Number.isInteger(index) || from === index) return;
        const items = mediaLoaderReadItems(node, group);
        const moving = items[from];
        if (!moving) return;
        // The entire target card is the hit area. A plain swap is all a reorder
        // needs, and it works the same for files and wired cards because the
        // order property is type-agnostic.
        items.splice(from, 1);
        items.splice(index, 0, moving);
        mediaLoaderWriteItems(node, group, items);
        mediaLoaderSyncGroup(node, group);
    });
    return card;
}

function mediaLoaderSyncGroup(node, group, items = mediaLoaderReadItems(node, group)) {
    const panel = node?.__h3MediaLoaderPanel;
    const list = panel?.querySelector?.(`[data-media-loader-section="${group.type}"] .h3-media-loader-list`);
    if (!list) return;
    const cards = new Map([...list.querySelectorAll(".h3-media-loader-card")]
        .map((card) => [card.dataset.itemKey, card]));
    list.querySelectorAll(".h3-media-loader-empty").forEach((empty) => empty.remove());

    const wanted = new Set(items.map((item) => mediaLoaderItemKey(item)));
    for (const [key, card] of cards) {
        if (wanted.has(key)) continue;
        if (card.__h3MediaLoaderAudio === mediaLoaderActiveAudio) {
            card.__h3MediaLoaderAudio.pause();
            mediaLoaderActiveAudio = null;
        }
        card.remove();
    }
    if (!items.length) {
        const empty = document.createElement("div");
        empty.className = "h3-media-loader-empty";
        empty.textContent = TEXT.mediaLoaderEmpty;
        list.append(empty);
        return;
    }
    let activeIndex = 0;
    items.forEach((item, index) => {
        const key = mediaLoaderItemKey(item);
        const enabled = item.enabled !== false;
        if (enabled) activeIndex += 1;
        const card = cards.get(key) || mediaLoaderCreateCard(node, group, item);
        // A wired card may gain a previewable artifact after 获取预览; refresh
        // only the thumbnail in place so the wire, order and hover state stay.
        mediaLoaderRefreshCardPreview(node, group, card, item);
        mediaLoaderUpdateCard(card, group, item, index, enabled, activeIndex);
        // Appending an existing card only moves it. Its image/video element stays
        // alive, so reordering another group cannot reload or flash previews.
        list.append(card);
    });
}

// Replace a pending wired thumbnail once its artifact appears (or changes).
// File cards keep their element for the process lifetime: re-creating them on
// every render would re-download every image after each reorder.
function mediaLoaderRefreshCardPreview(node, group, card, item) {
    if (item.kind !== "wired") return;
    const url = mediaLoaderItemPreviewUrl(item, group.type);
    if (!url || card.__h3MediaLoaderPreviewUrl === url) return;
    const previous = card.__h3MediaLoaderThumb;
    const thumb = mediaLoaderItemPreview(item, group.type);
    if (previous) previous.replaceWith(thumb);
    else card.prepend(thumb);
    card.__h3MediaLoaderThumb = thumb;
    card.__h3MediaLoaderPreviewUrl = url;
    if (group.type === "audio") {
        const play = card.querySelector(".h3-media-loader-play");
        // Rebinding hands the button the new <audio>; the old element and its
        // listeners are dropped with the previous thumbnail.
        mediaLoaderBindAudioCard(card, play, thumb.__h3MediaLoaderAudio);
    }
}

function mediaLoaderRender(node) {
    const panel = node?.__h3MediaLoaderPanel;
    if (!panel) return;
    const groups = MEDIA_LOADER_GROUPS.map((group) => [group, mediaLoaderReadItems(node, group)]);
    const total = groups.reduce((sum, [, items]) => sum + items.length, 0);
    const enabled = groups.reduce((sum, [, items]) => sum + items.filter((item) => item.enabled !== false).length, 0);
    if (node.__h3MediaLoaderCount) {
        node.__h3MediaLoaderCount.textContent = `${enabled}/${total}`;
        node.__h3MediaLoaderCount.title = ZH_BROWSER ? "\u542f\u7528\u6570\u91cf / \u7d20\u6750\u603b\u6570" : "Enabled / total media";
    }
    for (const [group, items] of groups) mediaLoaderSyncGroup(node, group, items);
    mediaLoaderResize(node);
}

function mediaLoaderResize(node) {
    const panel = node?.__h3MediaLoaderPanel;
    const domWidget = node?.__h3MediaLoaderWidget;
    if (!panel || !domWidget) return;
    const measure = () => {
        // Measure the natural content while the panel is not filling a previously
        // stretched DOM slot. The measured value is only the minimum, never a cap.
        panel.style.height = "auto";
        panel.style.minHeight = "0px";
        panel.style.maxHeight = "none";
        panel.style.flex = "0 0 auto";
        const contentHeight = Math.max(1, Math.ceil(panel.scrollHeight || panel.getBoundingClientRect?.().height || 0));
        const widgetHeight = Math.max(1, contentHeight + 8);
        node.__h3MediaLoaderMinWidgetHeight = widgetHeight;

        // Restore the fill layout after measuring. LiteGraph gives a DOM widget
        // its extra height through computedHeight when the user resizes the node.
        panel.style.height = "100%";
        panel.style.minHeight = `${contentHeight}px`;
        panel.style.maxHeight = "100%";
        panel.style.flex = "1 1 auto";
        domWidget.options ||= {};
        const getWidgetHeight = () => Math.max(1, Number(node.__h3MediaLoaderMinWidgetHeight) || widgetHeight);
        // No fixed computeSize or maxHeight here. This is the same growable DOM
        // widget contract used by the batch text-card node: extra node height is
        // allocated to the panel instead of becoming an empty node background.
        try {
            delete domWidget.computeSize;
        } catch {
            domWidget.computeSize = undefined;
        }
        domWidget.computeLayoutSize = () => {
            const height = getWidgetHeight();
            return { minHeight: height, maxHeight: undefined, minWidth: 0 };
        };
        domWidget.options.getMinHeight = getWidgetHeight;
        delete domWidget.options.getMaxHeight;
        delete domWidget.options.getHeight;
        const currentWidth = Number(node.size?.[0]) || 300;
        // Compute the fixed node chrome independently. Only grow a too-small
        // node to its content minimum; never shrink a user-resized node.
        const wasHidden = domWidget.hidden;
        const wasType = domWidget.type;
        let fixedSize = null;
        try {
            domWidget.hidden = true;
            domWidget.type = "hidden";
            fixedSize = node.computeSize?.();
        } finally {
            // Restore the type first: newer frontends derive hidden state from it.
            domWidget.type = wasType;
            domWidget.hidden = wasHidden;
        }
        if (Array.isArray(fixedSize) && typeof node.setSize === "function") {
            const width = Math.max(currentWidth, 320);
            const minimumHeight = Math.max(1, Math.ceil((fixedSize[1] || 0) + widgetHeight + 4));
            const currentHeight = Number(node.size?.[1]) || 0;
            if (currentHeight + 1 < minimumHeight) {
                node.setSize([width, minimumHeight]);
                if (Array.isArray(node.size)) {
                    node.size[0] = width;
                    node.size[1] = minimumHeight;
                }
            }
        }
        node._widgetSlotsDirty = true;
        node.setDirtyCanvas?.(true, true);
        app.graph?.setDirtyCanvas?.(true, true);
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(measure);
    else setTimeout(measure, 0);
}

function installMediaLoaderStyles() {
    let style = document.getElementById("h3-media-loader-styles");
    if (!style) {
        style = document.createElement("style");
        style.id = "h3-media-loader-styles";
        document.head.append(style);
    }
    style.textContent = `
      .h3-media-loader-panel { position:relative; display:flex; flex-direction:column; gap:8px; width:100%; height:100%; min-height:0; max-height:100%; flex:1 1 auto; align-self:stretch; box-sizing:border-box; padding:8px; border:1px solid #111; border-radius:6px; background:#222; color:var(--h3-native-widget-text,#ddd); font-size:12px; overflow:hidden; transition:border-color .14s ease, box-shadow .14s ease; }
      .h3-media-loader-panel.is-file-drop-target { border-color:#718ca6; box-shadow:inset 0 0 0 1px rgba(113,140,166,.34); }
      .h3-media-loader-panel.is-file-drop-target::after { content:attr(data-drop-label); position:absolute; inset:8px; z-index:20; display:flex; align-items:center; justify-content:center; box-sizing:border-box; border:1px dashed rgba(146,177,207,.62); border-radius:5px; background:rgba(25,28,32,.9); color:#d7e2ec; font-size:12px; font-weight:600; letter-spacing:.01em; pointer-events:none; }
      .h3-media-loader-toolbar { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:28px; padding-bottom:1px; }
      .h3-media-loader-heading { display:flex; align-items:baseline; gap:7px; min-width:0; }
      .h3-media-loader-title { font-weight:650; color:#eee; }
      .h3-media-loader-count { color:#888; font-size:10px; font-variant-numeric:tabular-nums; }
      .h3-media-loader-upload { border:1px solid #444; border-radius:4px; background:#2a2a2a; color:#ddd; padding:4px 8px; cursor:pointer; font-size:11px; line-height:1.35; }
      .h3-media-loader-upload:hover { background:#333; border-color:#666; color:#fff; }
      .h3-media-loader-groups { display:flex; flex:1 1 auto; flex-direction:column; gap:8px; min-width:0; min-height:0; }
      .h3-media-loader-section { min-width:0; border-top:1px solid #353535; padding-top:7px; }
      .h3-media-loader-header { display:flex; align-items:center; justify-content:space-between; gap:6px; margin:0 0 5px; color:#bdbdbd; font-size:10px; font-weight:650; line-height:1.2; }
      .h3-media-loader-list { display:grid; grid-template-columns:repeat(auto-fill,76px); gap:8px; min-height:26px; }
      .h3-media-loader-empty { display:flex; grid-column:1 / -1; align-items:center; min-height:26px; padding:0 5px; border:1px dashed #3c3c3c; border-radius:4px; color:#6f6f6f; font-size:10px; }
      .h3-media-loader-card { position:relative; display:block; min-width:0; aspect-ratio:1; overflow:visible; border:1px solid #393939; border-radius:5px; background:#161616; cursor:grab; outline:none; transition:border-color .14s ease, background .14s ease, transform .14s ease; }
      .h3-media-loader-card:hover, .h3-media-loader-card:focus-visible { border-color:#6b829b; background:#1a1d20; }
      .h3-media-loader-card:active { cursor:grabbing; }
      .h3-media-loader-card.is-dragging { opacity:.4; transform:scale(.96); }
      .h3-media-loader-card.is-drop-target { border-color:#7ea6cb; box-shadow:0 0 0 1px rgba(126,166,203,.45); }
      .h3-media-loader-card.is-disabled .h3-media-loader-thumb { opacity:.45; filter:grayscale(.7); }
      .h3-media-loader-card.is-disabled .h3-media-loader-label { left:4px; opacity:.6; }
      .h3-media-loader-card.is-disabled .h3-media-loader-tag { display:none; }
      .h3-media-loader-thumb { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; overflow:hidden; border-radius:4px; background:#101010; }
      .h3-media-loader-thumb.is-audio { background:#10201d; }
      .h3-media-loader-thumb.is-audio::before { content:""; position:absolute; inset:7px; border:1px solid rgba(70,206,182,.18); border-radius:3px; pointer-events:none; }
      .h3-media-loader-thumb > img, .h3-media-loader-thumb > video { position:relative; z-index:1; width:100%; height:100%; display:block; object-fit:contain; object-position:center; }
      .h3-media-loader-audio-player { display:none; }
      .h3-media-loader-audio-wave { position:relative; z-index:1; display:flex; align-items:center; justify-content:center; gap:4px; width:48%; height:42%; }
      .h3-media-loader-audio-wave i { display:block; width:4px; height:var(--h3-audio-bar-height); border-radius:3px; background:#35cdb9; box-shadow:0 0 0 1px rgba(0,0,0,.08); }
      .h3-media-loader-preview-fallback { color:#777; font-size:10px; }
      .h3-media-loader-card.is-audio::after { content:""; position:absolute; inset:48% 0 0; border-radius:0 0 4px 4px; pointer-events:none; background:linear-gradient(180deg,transparent,rgba(0,0,0,.86)); }
      .h3-media-loader-tag { position:absolute; bottom:4px; left:4px; z-index:2; min-width:12px; padding:2px 4px; border-radius:3px; background:rgba(8,8,8,.7); color:#e7e7e7; font-size:9px; line-height:1.15; text-align:center; font-variant-numeric:tabular-nums; pointer-events:none; }
      .h3-media-loader-duration { position:absolute; right:4px; bottom:4px; z-index:2; padding:2px 4px; border-radius:3px; background:rgba(8,8,8,.35); color:#f1f1f1; font-size:9px; line-height:1.15; font-variant-numeric:tabular-nums; text-shadow:0 1px 2px rgba(0,0,0,.45); pointer-events:none; }
      .h3-media-loader-label { position:absolute; right:4px; bottom:4px; left:25px; z-index:1; overflow:hidden; color:#eee; font-size:9px; line-height:1.2; text-overflow:ellipsis; white-space:nowrap; pointer-events:none; }
      .h3-media-loader-card.is-image .h3-media-loader-label, .h3-media-loader-card.is-video .h3-media-loader-label { display:none; }
      .h3-media-loader-play { position:absolute; right:4px; bottom:4px; z-index:4; width:17px; height:17px; padding:0; border:2px solid #222; border-radius:50%; background:#3b434a; color:#f1f1f1; cursor:pointer; display:flex; align-items:center; justify-content:center; font-family:Arial,sans-serif; font-size:10px; font-weight:700; line-height:1; opacity:0; visibility:hidden; transform:scale(.82); transition:opacity .15s ease, visibility .15s ease, transform .15s ease, background .15s ease; }
      .h3-media-loader-play-state { display:block; transform:translateY(1px); }
      .h3-media-loader-play::before { content:""; display:block; width:0; height:0; margin-left:1px; border-top:4px solid transparent; border-bottom:4px solid transparent; border-left:6px solid currentColor; }
      .h3-media-loader-card.is-playing .h3-media-loader-play::before { display:none; }
      .h3-media-loader-card:hover .h3-media-loader-play, .h3-media-loader-card:focus-within .h3-media-loader-play, .h3-media-loader-card.is-playing .h3-media-loader-play { opacity:1; visibility:visible; transform:scale(1); }
      .h3-media-loader-play:hover { background:#59636b; color:#fff; }
      .h3-media-loader-play:focus-visible { outline:1px solid #9aa6ae; outline-offset:1px; opacity:1; visibility:visible; }
      .h3-media-loader-remove { position:absolute; top:-7px; right:-7px; z-index:3; width:17px; height:17px; padding:0; border:2px solid #222; border-radius:50%; background:#3b434a; color:#f1f1f1; cursor:pointer; display:flex; align-items:center; justify-content:center; opacity:0; visibility:hidden; transform:scale(.82); transition:opacity .15s ease, visibility .15s ease, transform .15s ease, background .15s ease; }
      .h3-media-loader-remove svg { display:block; width:11px; height:11px; pointer-events:none; }
      .h3-media-loader-card:hover .h3-media-loader-remove, .h3-media-loader-card:focus-within .h3-media-loader-remove { opacity:1; visibility:visible; transform:scale(1); }
      .h3-media-loader-remove:hover { background:#8b4242; color:#fff; }
      .h3-media-loader-toggle { position:absolute; top:-7px; left:-7px; z-index:3; width:17px; height:17px; padding:0; border:2px solid #222; border-radius:50%; background:#3b434a; color:#f1f1f1; cursor:pointer; display:flex; align-items:center; justify-content:center; opacity:0; visibility:hidden; transform:scale(.82); transition:opacity .15s ease, visibility .15s ease, transform .15s ease, background .15s ease; }
      .h3-media-loader-toggle svg { width:10px; height:10px; pointer-events:none; }
      .h3-media-loader-toggle .h3-media-eye-off, .h3-media-loader-card.is-disabled .h3-media-eye-on { display:none; }
      .h3-media-loader-card.is-disabled .h3-media-eye-off { display:inline; }
      .h3-media-loader-card:hover .h3-media-loader-toggle, .h3-media-loader-card:focus-within .h3-media-loader-toggle { opacity:1; visibility:visible; transform:scale(1); }
      .h3-media-loader-toggle:hover { background:#59636b; color:#fff; }
      .h3-media-loader-toggle:focus-visible { outline:1px solid #9aa6ae; outline-offset:1px; }
      .h3-media-loader-toolbar-actions { display:flex; align-items:center; gap:6px; flex:0 0 auto; }
      .h3-media-loader-preview { border:1px solid #444; border-radius:4px; background:#2a2a2a; color:#ddd; padding:4px 8px; cursor:pointer; font-size:11px; line-height:1.35; transition:background .14s ease, border-color .14s ease, color .14s ease, opacity .14s ease; }
      .h3-media-loader-preview:hover { background:#333; border-color:#666; color:#fff; }
      .h3-media-loader-preview:disabled { cursor:progress; opacity:.55; }
      .h3-media-loader-wired-mark { position:absolute; left:-8px; bottom:-8px; z-index:4; display:none; width:16px; height:16px; padding:0; opacity:.82; cursor:help; background:center / 12px 12px no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%237ea6cb' stroke-width='1.7' stroke-linecap='round'%3E%3Cpath d='M3 13C3 6.2 10.8 9.8 13 3'/%3E%3C/svg%3E"); }
      .h3-media-loader-card.is-wired .h3-media-loader-wired-mark { display:block; }
      .h3-media-loader-card.is-disabled .h3-media-loader-wired-mark { opacity:.3; }
      /* 接线卡序号/名称与视频时长都保持原位（左下 4px / 右下 4px），不为曲标与独奏钮让位。 */
      .h3-media-loader-panel.is-advanced .h3-media-loader-play { left:50%; top:50%; right:auto; bottom:auto; translate:-50% -50%; }
      .h3-media-loader-solo { position:absolute; right:-7px; bottom:-7px; z-index:3; box-sizing:border-box; width:18px; height:18px; padding:0; border:2px solid #222; border-radius:50%; background:#3b434a; color:#f1f1f1; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:0; line-height:1; opacity:0; visibility:hidden; transform:scale(.82); transition:opacity .15s ease, visibility .15s ease, transform .15s ease, background .15s ease, color .15s ease; }
      .h3-media-loader-solo svg { display:block; width:10px; height:10px; pointer-events:none; }
      .h3-media-loader-solo-core { transform-box:fill-box; transform-origin:center; transition:transform .14s ease; }
      .h3-media-loader-card:hover .h3-media-loader-solo, .h3-media-loader-card:focus-within .h3-media-loader-solo { opacity:1; visibility:visible; transform:scale(1); }
      .h3-media-loader-solo:hover { background:#59636b; color:#fff; }
      .h3-media-loader-solo:focus-visible { outline:1px solid #9aa6ae; outline-offset:1px; opacity:1; visibility:visible; }
      .h3-media-loader-solo:active, .h3-media-loader-solo.is-pressed { background:#2e6b5d; color:#fff; }
      .h3-media-loader-solo:active .h3-media-loader-solo-core, .h3-media-loader-solo.is-pressed .h3-media-loader-solo-core { transform:scale(2.5625); }
    `;
}

function installMediaLoaderNode(nodeType, nodeData) {
    const advanced = nodeData?.name === MEDIA_LOADER_ADVANCED_CLASS;
    if (!advanced && nodeData?.name !== MEDIA_LOADER_CLASS) return;
    const marker = advanced ? "__h3EasyMediaLoaderAdvancedInstalled" : "__h3EasyMediaLoaderInstalled";
    if (nodeType.prototype[marker]) return;
    nodeType.prototype[marker] = true;
    installMediaLoaderStyles();
    if (advanced) {
        // The subclass declares 45 pairs of transport sockets for wired media.
        // They exist only in the submitted prompt, exactly like the main node's
        // virtual media transport, so they must never render as green dots.
        pruneTransportInputs(nodeData);
        if (nodeType?.nodeData && nodeType.nodeData !== nodeData) pruneTransportInputs(nodeType.nodeData);
        if (nodeType?.prototype?.constructor?.nodeData && nodeType.prototype.constructor.nodeData !== nodeData) {
            pruneTransportInputs(nodeType.prototype.constructor.nodeData);
        }
    }
    const originalPasteFiles = nodeType.prototype.pasteFiles;
    nodeType.prototype.pasteFiles = function pasteFilesH3MediaLoader(files) {
        const list = Array.from(files || []);
        if (!list.length && typeof originalPasteFiles === "function") return originalPasteFiles.apply(this, arguments);
        return mediaLoaderUploadFiles(this, list);
    };
    const setup = (node) => {
        if (!node || node.__h3MediaLoaderSetup || typeof node.addDOMWidget !== "function") return;
        node.__h3MediaLoaderSetup = true;
        // Same pruning as the plain loader, but the advanced node also owns a
        // visible `media` input that must survive: the transport regex only
        // matches media_<n>/media_type_<n>, so `media` is left alone.
        // `force` is required: the default guard only lets isTarget() nodes
        // through, and this loader is not one of them.
        pruneTransportInputsFromNode(node, { force: true });
        const stateWidget = getWidget(node, "media_state");
        mediaLoaderHideStateWidget(stateWidget);
        mediaLoaderHideStateWidget(getWidget(node, "media_slots"));
        const panel = document.createElement("div");
        panel.className = "h3-media-loader-panel" + (advanced ? " is-advanced" : "");
        panel.dataset.dropLabel = TEXT.mediaLoaderDrop;
        installMediaLoaderFileDrop(node, panel);
        panel.addEventListener("pointerdown", (event) => event.stopPropagation());
        panel.addEventListener("wheel", (event) => {
            // This node has no wheel-scrolling surface. Forward every wheel event
            // to LiteGraph so the canvas keeps its normal zoom behavior.
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            app.canvas?.processMouseWheel?.(event);
        }, { passive: false, capture: true });
        const toolbar = document.createElement("div");
        toolbar.className = "h3-media-loader-toolbar";
        const heading = document.createElement("div");
        heading.className = "h3-media-loader-heading";
        const title = document.createElement("span");
        title.className = "h3-media-loader-title";
        title.textContent = TEXT.mediaLoaderAll;
        const count = document.createElement("span");
        count.className = "h3-media-loader-count";
        heading.append(title, count);
        const upload = document.createElement("button");
        upload.type = "button";
        upload.className = "h3-media-loader-upload";
        upload.textContent = TEXT.mediaLoaderUpload;
        upload.title = TEXT.mediaLoaderUpload;
        upload.addEventListener("click", () => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "image/*,audio/*,video/*";
            input.multiple = true;
            input.addEventListener("change", () => {
                mediaLoaderUpload(node, input).catch((error) => console.error("Media Loader upload failed", error));
            }, { once: true });
            input.click();
        });
        const actions = document.createElement("div");
        actions.className = "h3-media-loader-toolbar-actions";
        actions.append(upload);
        if (advanced) {
            // Manual only: fetching previews queues real work, so it must never
            // happen just because a wire was dropped or a workflow was opened.
            const fetchPreview = document.createElement("button");
            fetchPreview.type = "button";
            fetchPreview.className = "h3-media-loader-preview";
            fetchPreview.textContent = TEXT.mediaLoaderFetchPreview;
            fetchPreview.title = TEXT.mediaLoaderFetchPreview;
            fetchPreview.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                mediaLoaderFetchPreviews(node).catch((error) => console.error("Media Loader preview fetch failed", error));
            });
            node.__h3MediaLoaderFetchPreview = fetchPreview;
            actions.append(fetchPreview);
        }
        toolbar.append(heading, actions);
        const groups = document.createElement("div");
        groups.className = "h3-media-loader-groups";
        panel.append(toolbar, groups);
        node.__h3MediaLoaderCount = count;
        for (const group of MEDIA_LOADER_GROUPS) {
            const section = document.createElement("section");
            section.className = "h3-media-loader-section";
            section.dataset.mediaLoaderSection = group.type;
            const header = document.createElement("div");
            header.className = "h3-media-loader-header";
            const sectionTitle = document.createElement("span");
            sectionTitle.textContent = group.type === "image" ? TEXT.mediaLoaderImages : group.type === "audio" ? TEXT.mediaLoaderAudio : TEXT.mediaLoaderVideos;
            header.append(sectionTitle);
            const list = document.createElement("div");
            list.className = "h3-media-loader-list";
            section.append(header, list);
            groups.append(section);
        }
        node.__h3MediaLoaderPanel = panel;
        const domWidget = node.addDOMWidget("h3_media_loader", "h3_media_loader", panel, {
            getValue: () => String(getWidget(node, "media_state")?.value || ""),
            setValue: (value) => { const widget = getWidget(node, "media_state"); if (widget) widget.value = String(value || ""); mediaLoaderRender(node); },
            serialize: false,
            // 同 h3_prompt_mentions：避免侧栏按自身的宽度重新渲染本控件，
            // 导致 WidgetLegacy.draw() 把节点内的媒体面板压窄。
            hideInPanel: true,
            getMinHeight: () => Math.max(1, Number(node.__h3MediaLoaderMinWidgetHeight) || 48),
            afterResize: () => mediaLoaderResize(node),
        });
        if (!domWidget) return;
        domWidget.serialize = false;
        setWidgetOption(domWidget, "serialize", false);
        node.__h3MediaLoaderWidget = domWidget;
        mediaLoaderRender(node);
        mediaLoaderResize(node);
        repairNodeLayout(node);
    };
    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3MediaLoader() {
        const result = originalCreated?.apply(this, arguments);
        localizeNodeInstance(this);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3MediaLoader(graph) {
        const result = originalAdded?.apply(this, arguments);
        localizeNodeInstance(this);
        setup(this);
        if (advanced) {
            pruneTransportInputsFromNode(this, { force: true });
            // A restored workflow may already have a native wire sitting on the
            // visible Media input; adopt it into the library the same way a
            // fresh drop is handled so both look identical after loading.
            const mediaInputIndex = getMediaInputIndex(this);
            if (mediaInputIndex >= 0 && this.inputs?.[mediaInputIndex]?.link != null) {
                scheduleNativeMediaConnectionConversion(this, mediaInputIndex);
            }
        }
        mediaLoaderRender(this);
        return result;
    };
    if (advanced) {
        // Only the advanced loader converts wires: the plain loader has no media
        // input, and the H3 nodes already install their own handler.
        const originalConnectInput = nodeType.prototype.onConnectInput;
        nodeType.prototype.onConnectInput = function onConnectInputH3MediaLoaderAdvanced(
            inputIndex, type, output, originNode, originSlot
        ) {
            if (rejectsMixedMediaConnection(this, inputIndex, output, originNode, originSlot)) return false;
            return originalConnectInput?.apply(this, arguments);
        };
        const originalAdvancedConnectionsChange = nodeType.prototype.onConnectionsChange;
        nodeType.prototype.onConnectionsChange = function onConnectionsChangeH3MediaLoaderAdvanced(type, index, connected, linkInfo) {
            const result = originalAdvancedConnectionsChange?.apply(this, arguments);
            const input = this.inputs?.[Number(index)];
            if (!this.__h3VirtualWireClearing && /^media(?:_\d+)?$/i.test(String(input?.name || ""))) {
                if (connected) scheduleNativeMediaConnectionConversion(this, Number(index), linkInfo);
                mediaLoaderRender(this);
            }
            return result;
        };
    }
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3MediaLoader(info) {
        const result = originalConfigure?.apply(this, arguments);
        localizeNodeInstance(this);
        setup(this);
        mediaLoaderRender(this);
        return result;
    };
    const originalGraphConfigured = nodeType.prototype.onGraphConfigured;
    nodeType.prototype.onGraphConfigured = function onGraphConfiguredH3MediaLoader() {
        const result = originalGraphConfigured?.apply(this, arguments);
        // Clipboard paste configures nodes one by one; repaint once the whole
        // pasted set exists so wired cards can resolve their sources.
        mediaLoaderRender(this);
        return result;
    };
    const originalResize = nodeType.prototype.onResize;
    nodeType.prototype.onResize = function onResizeH3MediaLoader(size) {
        const result = originalResize?.apply(this, arguments);
        if (this.__h3MediaLoaderSetup) mediaLoaderResize(this);
        return result;
    };
}

function installMediaBridgeNode(nodeType, nodeData) {
    if (nodeData?.name !== MEDIA_BRIDGE_CLASS) return;
    trimMediaBridgeNodeDataInputs(nodeData);
    if (nodeType?.nodeData && nodeType.nodeData !== nodeData) trimMediaBridgeNodeDataInputs(nodeType.nodeData);
    if (nodeType?.prototype?.constructor?.nodeData && nodeType.prototype.constructor.nodeData !== nodeData) {
        trimMediaBridgeNodeDataInputs(nodeType.prototype.constructor.nodeData);
    }
    if (nodeType.prototype.__h3EasyMediaBridgeInstalled) return;
    nodeType.prototype.__h3EasyMediaBridgeInstalled = true;

    const setup = (node) => {
        if (!node || node.__h3MediaBridgeSetup) return;
        node.__h3MediaBridgeSetup = true;
        localizeNodeInstance(node);
        for (const group of MEDIA_BRIDGE_GROUPS) {
            const widget = getWidget(node, group.count);
            if (!widget) continue;
            clampMediaBridgeWidgetValue(widget, group, widget.value);
            const original = widget.callback;
            widget.callback = function onMediaBridgeCountChanged(value) {
                original?.apply(this, arguments);
                clampMediaBridgeWidgetValue(widget, group, value);
                updateMediaBridgeWidgets(node);
            };
        }
        updateMediaBridgeWidgets(node, { force: true });
    };

    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3EasyMediaBridge() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };

    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3EasyMediaBridge(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this);
        updateMediaBridgeWidgets(this);
        return result;
    };

    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3EasyMediaBridge(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this);
        updateMediaBridgeWidgets(this, { force: true });
        return result;
    };
}

function installMediaSplitterNode(nodeType, nodeData) {
    if (nodeData?.name !== MEDIA_SPLITTER_CLASS) return;
    trimMediaSplitterNodeDataOutputs(nodeData);
    if (nodeType?.nodeData && nodeType.nodeData !== nodeData) trimMediaSplitterNodeDataOutputs(nodeType.nodeData);
    if (nodeType?.prototype?.constructor?.nodeData && nodeType.prototype.constructor.nodeData !== nodeData) {
        trimMediaSplitterNodeDataOutputs(nodeType.prototype.constructor.nodeData);
    }
    if (nodeType.prototype.__h3EasyMediaSplitterInstalled) return;
    nodeType.prototype.__h3EasyMediaSplitterInstalled = true;

    const setup = (node) => {
        if (!node || node.__h3MediaSplitterSetup) return;
        node.__h3MediaSplitterSetup = true;
        localizeNodeInstance(node);
        for (const group of MEDIA_SPLITTER_GROUPS) {
            const widget = getWidget(node, group.count);
            if (!widget) continue;
            clampMediaSplitterWidgetValue(widget, group, widget.value);
            const original = widget.callback;
            widget.callback = function onMediaSplitterCountChanged(value) {
                original?.apply(this, arguments);
                clampMediaSplitterWidgetValue(widget, group, value);
                updateMediaSplitterWidgets(node);
            };
        }
        updateMediaSplitterWidgets(node, { force: true });
    };

    const originalCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function onNodeCreatedH3EasyMediaSplitter() {
        const result = originalCreated?.apply(this, arguments);
        setup(this);
        return result;
    };
    const originalAdded = nodeType.prototype.onAdded;
    nodeType.prototype.onAdded = function onAddedH3EasyMediaSplitter(graph) {
        const result = originalAdded?.apply(this, arguments);
        setup(this);
        updateMediaSplitterWidgets(this);
        return result;
    };
    const originalConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function onConfigureH3EasyMediaSplitter(info) {
        const result = originalConfigure?.apply(this, arguments);
        setup(this);
        updateMediaSplitterWidgets(this, { force: true });
        return result;
    };
}

// ---------------------------------------------------------------------------
// Media Loader viewer.
// Ctrl + hover peeks at a thumbnail (image or the first frame of a video,
// never playing) and closes again on its own; clicking a card opens a
// persistent viewer for images, audio and video that only closes on request.
// ---------------------------------------------------------------------------

const MEDIA_VIEWER_CLICK_TOLERANCE = 6;
let mediaViewerState = null;
let mediaViewerPointer = { x: -1, y: -1 };
let mediaViewerPress = null;

function mediaLoaderDisplayPath(storage, subfolder, filename) {
    const folder = String(subfolder || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
    const base = String(storage || "input");
    const name = String(filename || "").replaceAll("\\", "/").replace(/^\/+/, "");
    return `${base}/${folder ? `${folder}/` : ""}${name}`;
}

function mediaLoaderPreviewDescriptor(item, type) {
    const url = mediaLoaderItemPreviewUrl(item, type);
    if (!url) return null;
    if (item?.kind === "wired") {
        const asset = mediaLoaderWiredAsset(item);
        const filename = String(asset?.filename || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
        if (!filename) return null;
        return {
            url,
            type,
            filename: filename.split("/").pop() || filename,
            path: mediaLoaderDisplayPath(asset?.storage, asset?.subfolder, filename),
            label: mediaLoaderItemLabel(item),
        };
    }
    const filename = String(item?.filename || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
    if (!filename) return null;
    const parts = filename.split("/");
    const name = parts.pop() || filename;
    return {
        url,
        type,
        filename: name,
        path: mediaLoaderDisplayPath("input", parts.join("/"), name),
        label: filename,
    };
}

function installMediaViewerStyles() {
    if (document.getElementById("h3-media-viewer-styles")) return;
    const style = document.createElement("style");
    style.id = "h3-media-viewer-styles";
    style.textContent = `
      .h3-media-viewer-root { position: fixed; inset: 0; z-index: 10095; pointer-events: none; }
      .h3-media-peek { position: fixed; left: 0; top: 0; z-index: 1; pointer-events: none; overflow: hidden; border: 1px solid rgba(255,255,255,.16); border-radius: 10px; background: #0d0e10; box-shadow: 0 18px 48px rgba(0,0,0,.6); }
      .h3-media-peek[hidden], .h3-media-viewer[hidden] { display: none !important; }
      .h3-media-peek:not(.is-ready) { visibility: hidden; }
      .h3-media-peek img, .h3-media-peek video { display: block; width: auto; height: auto; max-width: min(860px, 78vw); max-height: min(860px, 84vh); object-fit: contain; background: #0d0e10; }
      .h3-media-viewer { position: fixed; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; pointer-events: auto; font-family: "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", system-ui, -apple-system, sans-serif; }
      .h3-media-viewer-backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.66); }
      .h3-media-viewer-dialog { position: relative; display: flex; flex-direction: column; min-width: min(300px, calc(100vw - 48px)); max-width: calc(100vw - 48px); max-height: calc(100vh - 48px); overflow: hidden; border: 1px solid rgba(255,255,255,.14); border-radius: 12px; background: #1b1c20; color: #e6e6e6; box-shadow: 0 28px 72px rgba(0,0,0,.66), inset 0 1px 0 rgba(255,255,255,.05); }
      .h3-media-viewer-close { position: absolute; top: 8px; right: 8px; z-index: 3; width: 28px; height: 28px; padding: 0; border: 1px solid transparent; border-radius: 8px; background: rgba(20,21,24,.72); color: rgba(230,230,230,.72); cursor: pointer; font: inherit; font-size: 19px; font-weight: 500; line-height: 1; display: flex; align-items: center; justify-content: center; transition: background .15s ease, border-color .15s ease, color .15s ease; }
      .h3-media-viewer-close:hover, .h3-media-viewer-close:focus-visible { border-color: rgba(168,199,250,.36); background: rgba(168,199,250,.16); color: #fff; outline: none; }
      .h3-media-viewer-stage { display: flex; align-items: center; justify-content: center; min-width: 0; min-height: 120px; padding: 16px; box-sizing: border-box; overflow: auto; background: #111214; }
      .h3-media-viewer-stage > img, .h3-media-viewer-stage > video { display: block; width: auto; height: auto; max-width: min(82vw, 1180px); max-height: calc(100vh - 190px); object-fit: contain; border-radius: 6px; background: #0b0c0d; }
      .h3-media-viewer-audio { display: flex; flex-direction: column; align-items: center; gap: 14px; width: min(440px, 74vw); padding: 26px 10px 12px; box-sizing: border-box; }
      .h3-media-viewer-wave { display: flex; align-items: center; justify-content: center; gap: 7px; height: 84px; }
      .h3-media-viewer-wave i { display: block; width: 7px; height: var(--h3-viewer-bar-height, 50%); border-radius: 4px; background: linear-gradient(180deg, #45d6c2, #2fa796); }
      .h3-media-viewer-audio audio { width: 100%; }
      .h3-media-viewer-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex: 0 0 auto; padding: 10px 14px; border-top: 1px solid rgba(255,255,255,.09); background: #1b1c20; }
      .h3-media-viewer-meta { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      .h3-media-viewer-name { overflow: hidden; color: #ededed; font-size: 13px; font-weight: 600; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
      .h3-media-viewer-path { overflow: hidden; color: #8b919c; font-size: 11px; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
      .h3-media-viewer-open { flex: 0 0 auto; padding: 5px 10px; border: 1px solid rgba(168,199,250,.34); border-radius: 7px; background: rgba(168,199,250,.1); color: #cfe0fd; font-size: 12px; font-weight: 500; line-height: 1.35; text-decoration: none; white-space: nowrap; transition: background .15s ease, border-color .15s ease, color .15s ease; }
      .h3-media-viewer-open:hover, .h3-media-viewer-open:focus-visible { border-color: rgba(168,199,250,.6); background: rgba(168,199,250,.2); color: #fff; outline: none; }
    `;
    document.head.append(style);
}

function ensureMediaViewer() {
    if (mediaViewerState?.root?.isConnected) return mediaViewerState;
    const root = document.createElement("div");
    root.className = "h3-media-viewer-root";

    const peek = document.createElement("div");
    peek.className = "h3-media-peek";
    peek.hidden = true;
    const peekStage = document.createElement("div");
    peekStage.className = "h3-media-peek-stage";
    peek.append(peekStage);

    const modal = document.createElement("div");
    modal.className = "h3-media-viewer";
    modal.hidden = true;
    const backdrop = document.createElement("div");
    backdrop.className = "h3-media-viewer-backdrop";
    const dialog = document.createElement("div");
    dialog.className = "h3-media-viewer-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", TEXT.mediaViewerPreview);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "h3-media-viewer-close";
    close.textContent = "\u00d7";
    close.title = TEXT.mediaViewerClose;
    close.setAttribute("aria-label", TEXT.mediaViewerClose);
    const stage = document.createElement("div");
    stage.className = "h3-media-viewer-stage";
    const footer = document.createElement("div");
    footer.className = "h3-media-viewer-footer";
    const meta = document.createElement("div");
    meta.className = "h3-media-viewer-meta";
    const name = document.createElement("div");
    name.className = "h3-media-viewer-name";
    const path = document.createElement("div");
    path.className = "h3-media-viewer-path";
    meta.append(name, path);
    const openLink = document.createElement("a");
    openLink.className = "h3-media-viewer-open";
    openLink.target = "_blank";
    openLink.rel = "noopener noreferrer";
    openLink.textContent = TEXT.mediaViewerOpenOriginal;
    footer.append(meta, openLink);
    dialog.append(close, stage, footer);
    modal.append(backdrop, dialog);
    root.append(peek, modal);
    document.body.append(root);

    backdrop.addEventListener("click", closeMediaViewer);
    close.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeMediaViewer();
    });

    mediaViewerState = { root, peek, peekStage, modal, stage, name, path, openLink, peekKey: "", peekMedia: null };
    return mediaViewerState;
}

function mediaLoaderPeekSource(target) {
    const element = target instanceof Element ? target : target?.parentElement || null;
    const thumb = element?.closest?.(".h3-media-loader-thumb");
    if (!thumb) return null;
    const media = thumb.querySelector(":scope > img, :scope > video");
    if (!media) return null;
    const url = media.currentSrc || media.src || "";
    if (!url) return null;
    if (media.tagName === "IMG") {
        if (!media.complete || !media.naturalWidth) return null;
        return { type: "image", url, key: `image|${url}` };
    }
    if (media.tagName === "VIDEO") {
        if (!media.readyState || !media.videoWidth) return null;
        return { type: "video", url, key: `video|${url}` };
    }
    return null;
}

function positionMediaPeek(x, y) {
    const state = mediaViewerState;
    if (!state || state.peek.hidden) return;
    const rect = state.peek.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const margin = 8;
    const gap = 18;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    let left = x + gap;
    let top = y + gap;
    if (left + rect.width > vw - margin) left = x - gap - rect.width;
    if (top + rect.height > vh - margin) top = y - gap - rect.height;
    left = Math.max(margin, Math.min(left, Math.max(margin, vw - margin - rect.width)));
    top = Math.max(margin, Math.min(top, Math.max(margin, vh - margin - rect.height)));
    state.peek.style.left = `${Math.round(left)}px`;
    state.peek.style.top = `${Math.round(top)}px`;
}

function showMediaPeek(source, x, y) {
    const state = ensureMediaViewer();
    if (state.peekKey === source.key && state.peekMedia) {
        positionMediaPeek(x, y);
        return;
    }
    if (state.peekMedia) {
        state.peekMedia.removeAttribute("src");
        try { state.peekMedia.load?.(); } catch {}
        state.peekMedia = null;
    }
    state.peekKey = source.key;
    state.peek.classList.remove("is-ready");
    state.peek.hidden = false;
    const media = document.createElement(source.type === "video" ? "video" : "img");
    if (source.type === "video") {
        // Cover only: muted and never played, so the peek shows the first frame.
        media.muted = true;
        media.playsInline = true;
        media.preload = "auto";
        media.controls = false;
        media.disablePictureInPicture = true;
    } else {
        media.alt = "";
        media.draggable = false;
    }
    const ready = () => {
        if (state.peekKey !== source.key || state.peekMedia !== media) return;
        state.peek.classList.add("is-ready");
        positionMediaPeek(mediaViewerPointer.x, mediaViewerPointer.y);
    };
    media.addEventListener(source.type === "video" ? "loadeddata" : "load", ready, { once: true });
    media.addEventListener("error", () => {
        if (state.peekMedia === media) hideMediaPeek();
    }, { once: true });
    media.src = source.url;
    state.peekMedia = media;
    state.peekStage.replaceChildren(media);
    positionMediaPeek(x, y);
}

function hideMediaPeek() {
    const state = mediaViewerState;
    if (!state?.peek || (state.peek.hidden && !state.peekMedia)) return;
    state.peek.hidden = true;
    state.peek.classList.remove("is-ready");
    state.peekKey = "";
    if (state.peekMedia) {
        state.peekMedia.removeAttribute("src");
        try { state.peekMedia.load?.(); } catch {}
        state.peekMedia = null;
    }
    state.peekStage.replaceChildren();
}

function openMediaViewer(descriptor) {
    if (!descriptor?.url) return;
    const state = ensureMediaViewer();
    hideMediaPeek();
    if (!state.modal.hidden) closeMediaViewer();
    if (mediaLoaderActiveAudio && !mediaLoaderActiveAudio.paused) mediaLoaderActiveAudio.pause();
    const stage = state.stage;
    stage.replaceChildren();
    if (descriptor.type === "image") {
        const image = document.createElement("img");
        image.alt = "";
        image.draggable = false;
        image.src = descriptor.url;
        stage.append(image);
    } else if (descriptor.type === "video") {
        const video = document.createElement("video");
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        video.preload = "auto";
        video.src = descriptor.url;
        stage.append(video);
        video.play?.().catch(() => {});
    } else if (descriptor.type === "audio") {
        const wrap = document.createElement("div");
        wrap.className = "h3-media-viewer-audio";
        const wave = document.createElement("div");
        wave.className = "h3-media-viewer-wave";
        for (const height of [34, 62, 92, 54, 100, 72, 42]) {
            const bar = document.createElement("i");
            bar.style.setProperty("--h3-viewer-bar-height", `${height}%`);
            wave.append(bar);
        }
        const audio = document.createElement("audio");
        audio.controls = true;
        audio.autoplay = true;
        audio.preload = "auto";
        audio.src = descriptor.url;
        wrap.append(wave, audio);
        stage.append(wrap);
        audio.play?.().catch(() => {});
    }
    state.name.textContent = descriptor.filename || descriptor.label || "";
    state.name.title = descriptor.label || descriptor.filename || "";
    state.path.textContent = `${TEXT.mediaViewerLocation}  ${descriptor.path}`;
    state.path.title = descriptor.path;
    state.openLink.href = descriptor.url;
    state.modal.hidden = false;
}

function closeMediaViewer() {
    const state = mediaViewerState;
    if (!state?.modal || state.modal.hidden) return;
    state.modal.hidden = true;
    state.stage.querySelectorAll("video, audio").forEach((media) => {
        try { media.pause(); } catch {}
        media.removeAttribute("src");
        try { media.load(); } catch {}
    });
    state.stage.replaceChildren();
    state.openLink.removeAttribute("href");
    state.name.textContent = "";
    state.name.removeAttribute("title");
    state.path.textContent = "";
    state.path.removeAttribute("title");
}

function installMediaViewer() {
    if (typeof document === "undefined" || document.__h3MediaViewerInstalled) return;
    document.__h3MediaViewerInstalled = true;
    installMediaViewerStyles();
    ensureMediaViewer();

    document.addEventListener("pointermove", (event) => {
        mediaViewerPointer = { x: event.clientX, y: event.clientY };
        if (!mediaViewerState?.modal?.hidden) return;
        if (!(event.ctrlKey || event.metaKey)) {
            hideMediaPeek();
            return;
        }
        const source = mediaLoaderPeekSource(event.target);
        if (!source) {
            hideMediaPeek();
            return;
        }
        showMediaPeek(source, event.clientX, event.clientY);
    }, true);

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && mediaViewerState && !mediaViewerState.modal.hidden) {
            event.preventDefault();
            event.stopPropagation();
            closeMediaViewer();
            return;
        }
        if (event.key !== "Control" && event.key !== "Meta") return;
        if (!mediaViewerState?.modal?.hidden) return;
        // Pressing Ctrl while the cursor already rests on a thumbnail: resolve
        // the media under the last known pointer position right away.
        if (mediaViewerPointer.x < 0 || mediaViewerPointer.y < 0) return;
        const hovered = document.elementFromPoint(mediaViewerPointer.x, mediaViewerPointer.y);
        const source = mediaLoaderPeekSource(hovered);
        if (source) showMediaPeek(source, mediaViewerPointer.x, mediaViewerPointer.y);
    }, true);

    document.addEventListener("keyup", (event) => {
        if (event.key === "Control" || event.key === "Meta") hideMediaPeek();
    }, true);

    const dismissPeek = () => hideMediaPeek();

    document.addEventListener("pointerdown", (event) => {
        hideMediaPeek();
        mediaViewerPress = null;
        if (event.button !== 0) return;
        if (mediaViewerState && !mediaViewerState.modal.hidden) return;
        const target = event.target instanceof Element ? event.target : null;
        const card = target?.closest?.(".h3-media-loader-card");
        if (!card || target.closest("button, a, .h3-media-loader-wired-mark")) return;
        const descriptor = card.__h3MediaLoaderPreview;
        if (!descriptor?.url) return;
        mediaViewerPress = { card, descriptor, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    }, true);

    document.addEventListener("pointerup", (event) => {
        const press = mediaViewerPress;
        mediaViewerPress = null;
        if (!press || event.button !== 0 || event.pointerId !== press.pointerId) return;
        // A drag (reorder) or any real movement is not a click.
        if (Math.abs(event.clientX - press.x) > MEDIA_VIEWER_CLICK_TOLERANCE
            || Math.abs(event.clientY - press.y) > MEDIA_VIEWER_CLICK_TOLERANCE) return;
        if (!press.card.isConnected || mediaLoaderInternalDrag) return;
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest?.("button, a, .h3-media-loader-wired-mark")) return;
        const descriptor = press.descriptor?.url ? press.descriptor : press.card.__h3MediaLoaderPreview;
        if (!descriptor?.url) return;
        openMediaViewer(descriptor);
    }, true);

    document.addEventListener("pointercancel", () => { mediaViewerPress = null; }, true);
    document.addEventListener("dragstart", dismissPeek, true);
    document.addEventListener("wheel", dismissPeek, { capture: true, passive: true });
    document.addEventListener("scroll", dismissPeek, true);
    document.addEventListener("contextmenu", dismissPeek, true);
    window.addEventListener("blur", () => {
        hideMediaPeek();
        mediaViewerPress = null;
    });
    window.addEventListener("resize", dismissPeek);
}

function install() {
    if (installed) return;
    installed = true;
    patchCanvas();
    patchGraphToPrompt();
    patchEditorKeyHandling();
    installNativeThemeWatcher();
    installMediaLoaderClipboardPaste();
    installMediaViewer();
    for (const delay of [0, 100, 500, 1200]) setTimeout(() => patchCanvas(), delay);
    setTimeout(() => installQuickCreateCapture(app.canvas), 0);
    setTimeout(() => installQuickCreateCapture(app.canvas), 250);
    document.addEventListener("pointerdown", (event) => {
        for (const node of app.graph?._nodes || []) {
            const state = node?.__h3MentionMenu;
            if (!state) continue;
            if (state.element?.contains?.(event.target) || node.__h3EditorWrap?.contains?.(event.target)) continue;
            closeMentionMenu(node);
        }
    }, true);
    setTimeout(() => loadPromptOptimizerSettings().catch(() => {}), 0);
    const style = document.createElement("style");
    style.textContent = `
      .h3-prompt-editor-wrap {
        position: relative; display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; max-height: 100%;
        box-sizing: border-box; padding: 0; border-radius: var(--h3-native-widget-radius, 0); overflow: hidden; contain: size layout paint;
      }
      .h3-prompt-editor {
        --h3-prompt-text-size: var(--h3-native-widget-text-size, var(--comfy-textarea-font-size, 12px));
        display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; max-height: 100%; box-sizing: border-box;
        padding: var(--h3-native-widget-padding, 2px);
        padding-bottom: calc(var(--h3-native-widget-padding, 2px) + 24px); overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
        white-space: pre-wrap; overflow-wrap: anywhere; border: 0; border-radius: var(--h3-native-widget-radius, 0); outline: none;
        resize: none; background-color: var(--h3-native-widget-bg, var(--comfy-input-bg, #222));
        color: var(--h3-native-widget-text, var(--input-text, #ddd)); caret-color: var(--h3-native-widget-text, var(--input-text, #ddd));
        font-family: Consolas, "Courier New", monospace; font-size: var(--h3-prompt-text-size); font-weight: 400;
        font-style: normal; line-height: var(--h3-native-widget-line-height, normal); letter-spacing: 0;
      }
      .h3-prompt-editor :not(.h3-mention-chip):not(.h3-mention-chip *):not(.h3-dialogue-block):not(.h3-dialogue-block *) {
        font-family: Consolas, "Courier New", monospace !important; font-size: var(--h3-prompt-text-size) !important;
        font-weight: 400 !important; font-style: normal !important; line-height: var(--h3-native-widget-line-height, normal) !important; letter-spacing: 0 !important;
      }
      .h3-prompt-editor-wrap.h3-native-vue-nodes .h3-prompt-editor:focus {
        box-shadow: 0 0 0 1px var(--h3-native-widget-focus, var(--h3-native-widget-outline, rgba(255,255,255,.18)));
      }
      .h3-prompt-editor-wrap.is-external .h3-prompt-editor {
        color: var(--h3-native-widget-muted, rgba(255,255,255,.42)); caret-color: transparent; cursor: not-allowed; opacity: .72;
      }
      .h3-prompt-editor-wrap.is-external .h3-prompt-editor:focus { box-shadow: none; }
      .h3-prompt-editor-wrap.is-loading .h3-prompt-editor { cursor: wait; opacity: .72; }
      .h3-prompt-editor:empty::before { content: attr(data-placeholder); color: var(--h3-native-widget-muted, rgba(255,255,255,.38)); pointer-events: none; }
      .h3-prompt-editor-status {
        position: absolute; left: 12px; bottom: 4px; z-index: 3; display: inline-flex; align-items: center; gap: 5px; max-width: calc(100% - 92px);
        overflow: hidden; color: var(--h3-native-widget-text, rgba(255,255,255,.78)); pointer-events: auto; user-select: none;
        font: 600 9px/18px Consolas, "Courier New", monospace; letter-spacing: 0; white-space: nowrap; text-overflow: ellipsis;
      }
      .h3-prompt-editor-status[hidden] { display: none !important; }
      .h3-prompt-editor-status-spinner {
        display: inline-block; width: 8px; height: 8px; flex: 0 0 8px; box-sizing: border-box; border: 1px solid currentColor; border-radius: 50%; opacity: .56;
      }
      .h3-prompt-editor-status-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; opacity: .56; }
      .h3-prompt-editor-status.is-loading .h3-prompt-editor-status-spinner { border-right-color: transparent; animation: h3-prompt-status-spin .72s linear infinite; }
      .h3-prompt-editor-status-cancel {
        appearance: none; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; flex: 0 0 16px; padding: 0;
        border: 1px solid transparent; border-radius: 3px; outline: none; background: transparent; color: inherit; opacity: .5; cursor: pointer;
        font: 600 7px/1 Consolas, "Courier New", monospace; letter-spacing: 0; transition: opacity .12s ease, background-color .12s ease, border-color .12s ease;
      }
      .h3-prompt-editor-status-cancel:hover, .h3-prompt-editor-status-cancel:focus-visible {
        opacity: .82; background: rgba(255,255,255,.045); border-color: rgba(255,255,255,.1);
      }
      @keyframes h3-prompt-status-spin { to { transform: rotate(360deg); } }
      .h3-prompt-editor-tools {
        position: absolute; right: 14px; left: 8px; bottom: 4px; z-index: 3; display: flex; align-items: center;
        justify-content: flex-end; gap: 3px; pointer-events: none;
      }
      /* 容器铺满底部一行，但不拦截事件（否则会挡住编辑器底部的点击），只有子控件可交互。
         浮窗默认不吃事件；带 is-interactive 的（改名输入框）才放开。 */
      .h3-prompt-editor-tools > * { pointer-events: auto; }
      .h3-prompt-editor-tools > .h3-prompt-slot-tip:not(.is-interactive) { pointer-events: none; }
      .h3-prompt-slot-switch, .h3-prompt-source-switch {
        display: inline-flex; align-items: center; padding: 1px; border: 1px solid rgba(255,255,255,.12); border-radius: 5px;
        background: rgba(14,16,20,.75); box-shadow: 0 1px 3px rgba(0,0,0,.32); user-select: none;
      }
      /* 槽位上限 20，多到超出节点宽度时横向滚动兜住。
         内边距只留 1px：删除入口已经移到浮窗右上角，不再需要给按钮内的角标留裁剪余量，
         槽位组和旁边「原文/优化后」组才是等高的一条。 */
      .h3-prompt-slot-switch {
        max-width: 100%; min-width: 0; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain;
        padding: 1px; scrollbar-width: none; -ms-overflow-style: none;
      }
      .h3-prompt-slot-switch::-webkit-scrollbar { display: none; }
      .h3-prompt-slot-segment, .h3-prompt-slot-add, .h3-prompt-source-segment {
        appearance: none; display: inline-flex; align-items: center; justify-content: center; position: relative;
        min-width: 17px; height: 17px; padding: 1.5px 4px 0; margin: 0; border: 1px solid transparent; border-radius: 4px; outline: none;
        box-sizing: border-box; /* 17px 含边框；顶 1.5 底 0 → 8.5px 字的行盒中心 9.25，比盒中心低 0.25px（2px 偏低、对称 1px 偏高、1px 略高，再收 0.5） */
        background: transparent; color: rgba(255,255,255,.92); opacity: .5; cursor: pointer; user-select: none;
        font: 600 8.5px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: 0;
        transition: opacity .12s ease, background-color .12s ease, border-color .12s ease, color .12s ease,
                    transform .13s cubic-bezier(.2,.7,.3,1), box-shadow .13s ease;
      }
      .h3-prompt-slot-segment:hover, .h3-prompt-slot-add:hover, .h3-prompt-source-segment:hover,
      .h3-prompt-slot-segment:focus-visible, .h3-prompt-slot-add:focus-visible, .h3-prompt-source-segment:focus-visible {
        opacity: 1; color: #fff; background: rgba(255,255,255,.085); border-color: rgba(255,255,255,.21);
      }
      .h3-prompt-slot-segment.is-active, .h3-prompt-source-segment.is-active {
        opacity: 1; background: rgba(0,226,187,.3); border-color: rgba(0,226,187,.3);
        -webkit-backdrop-filter: blur(1px); backdrop-filter: blur(1px);
      }
      .h3-prompt-slot-segment.is-active:hover, .h3-prompt-source-segment.is-active:hover,
      .h3-prompt-slot-segment.is-active:focus-visible, .h3-prompt-source-segment.is-active:focus-visible {
        background: rgba(0,226,187,.37); border-color: rgba(0,226,187,.46);
      }
      .h3-prompt-slot-segment.is-empty:not(.is-active), .h3-prompt-source-segment.is-empty:not(.is-active) { opacity: .4; }
      .h3-prompt-slot-segment.is-empty:hover, .h3-prompt-source-segment.is-empty:hover { opacity: .76; }
      /* 槽位段可以按住拖动排序：常态给 grab，拖动期间整条都 grabbing（指针常常不在被拖的那格上）。 */
      .h3-prompt-slot-segment { cursor: grab; }
      .h3-prompt-slot-switch.is-reordering, .h3-prompt-slot-switch.is-reordering .h3-prompt-slot-segment { cursor: grabbing; }
      /* 被拿起来的那一格变成虚线空位、并小幅缩小一圈（缩的是渲染不改布局，
         且绕中心缩放 → 中线位置不变，插入点判定不会因缩小而抖）。 */
      .h3-prompt-slot-segment.is-dragging,
      .h3-prompt-slot-segment.is-dragging.is-active,
      .h3-prompt-slot-segment.is-dragging.is-empty {
        opacity: .46; background: transparent; border-color: rgba(0,226,187,.42); border-style: dashed;
        -webkit-backdrop-filter: none; backdrop-filter: none;
        transform: scale(.84);
      }
      /* 落点回到原位（松手不会改变顺序）：恢复原尺寸 + 高亮，等于"松手就停在这儿"。
         必须排在上面那条之后 —— 同权重靠后覆盖。 */
      .h3-prompt-slot-segment.is-dragging.is-drop-home {
        opacity: 1; transform: scale(1);
        border-style: solid; border-color: rgba(0,226,187,.66);
        background: rgba(0,226,187,.2);
        box-shadow: 0 0 0 1px rgba(0,226,187,.16), 0 0 5px rgba(0,226,187,.26);
      }
      /* 插入位置光标：骑在两条槽位的缝上（左右各露 1px），2px 青绿竖条 + 一点辉光。
         用伪元素而不是插一个占位节点 —— 槽位条会重排/横滚，多一个节点就要多养一份定位逻辑。 */
      .h3-prompt-slot-segment.is-drop-before::before,
      .h3-prompt-slot-segment.is-drop-after::after {
        content: ""; position: absolute; top: 0; bottom: 0; width: 2px; border-radius: 1px; pointer-events: none;
        background: rgba(0,226,187,.95); box-shadow: 0 0 4px rgba(0,226,187,.62);
      }
      .h3-prompt-slot-segment.is-drop-before::before { left: -1px; }
      .h3-prompt-slot-segment.is-drop-after::after { right: -1px; }
      /* 序号格：固定行高 + 裁掉溢出，才会有地方做"数字往上滚一格"（两行数字上下堆叠）。
         不给 min-width —— 一位数/两位数的宽度差（约 2.4px）本来就在按钮上，硬撑齐会连带
         把所有槽位加宽、把槽位条顶出节点。
         行高只在这一处定义（--h3-slot-label-line），翻号的占位盒、两层数字都吃它。 */
      .h3-prompt-slot-segment-label {
        --h3-slot-label-line: 8.5px;
        position: relative; display: inline-block; overflow: hidden;
        height: var(--h3-slot-label-line); line-height: var(--h3-slot-label-line); text-align: center;
      }
      /* 翻号：占位盒（隐藏的终点号）负责撑宽度，两层数字绝对定位浮在上面、不参与排版 ——
         否则 12→3 时这一格会先撑成两位数宽，整条槽位条跟着"变长又缩回"。 */
      .h3-prompt-slot-segment-roll { display: block; position: relative; will-change: transform; }
      .h3-prompt-slot-segment-roll-sizer {
        display: block; height: var(--h3-slot-label-line); line-height: var(--h3-slot-label-line);
        visibility: hidden;
      }
      .h3-prompt-slot-segment-roll-cell {
        position: absolute; left: 0; right: 0; top: 0; height: var(--h3-slot-label-line);
        line-height: var(--h3-slot-label-line); text-align: center;
      }
      /* 横向翻号（被推开的格子按"被往哪边推"决定数字往哪边切）：两层数字在 x 轴上左右排开，
         各占一格宽（= 占位盒宽度 = 终点号宽度），靠 label 的 overflow:hidden 只露出当前那一格。
         宽度契约和纵向完全一样 —— 宽度始终只由终点号决定，槽位条总长不变。
         right 交还 auto 是为了让内联的 left:100% 生效（基础规则里 left/right 同时给会把格子拉开）。 */
      .h3-prompt-slot-segment-roll.is-x > .h3-prompt-slot-segment-roll-cell {
        right: auto; width: 100%; white-space: nowrap;
      }
      /* 数值步进（只有被拖那一格）：占位盒照样是隐藏的终点号撑宽度，跳动的数字绝对定位盖上去。
         这里放宽 overflow —— 正向拖动（10→5）头几步仍是两位数，占位盒只有一位宽，
         宁可让数字多露半像素也别裁掉（两行翻号才必须裁，它靠裁掉外面那行）。 */
      .h3-prompt-slot-segment-label.is-counting { overflow: visible; }
      .h3-prompt-slot-segment-count {
        position: absolute; left: 0; right: 0; top: 0; height: var(--h3-slot-label-line);
        line-height: var(--h3-slot-label-line); text-align: center; white-space: nowrap;
      }
      .h3-prompt-slot-add { min-width: 15px; padding: 1.5px 3px 0; }
      .h3-prompt-slot-add.is-full { opacity: .22; cursor: not-allowed; }
      .h3-prompt-slot-name {
        appearance: none; display: inline-flex; align-items: center; justify-content: center; position: relative;
        min-width: 25px; max-width: 88px; height: 17px; padding: 1.5px 5px 0; margin-right: 1px; box-sizing: border-box;
        border: 1px solid rgba(0,226,187,.22); border-radius: 4px; outline: none;
        background: rgba(0,226,187,.08); color: rgba(255,255,255,.78); opacity: .68; cursor: pointer; user-select: none;
        font: 600 8.5px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: 0;
        transition: opacity .12s ease, border-color .12s ease, color .12s ease, background-color .12s ease;
      }
      .h3-prompt-slot-name:hover, .h3-prompt-slot-name:focus-visible {
        opacity: 1; color: rgba(255,255,255,.94); border-color: rgba(0,226,187,.36); background: rgba(0,226,187,.11);
      }
      .h3-prompt-slot-name.is-editing { min-width: 56px; }
      .h3-prompt-slot-name-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1; }
      .h3-prompt-slot-name-input {
        width: 66px; height: 14px; padding: 1.5px 2px 0; border: 0; border-radius: 3px; outline: none; box-sizing: border-box;
        background: rgba(255,255,255,.08); color: rgba(255,255,255,.95);
        font: 600 8.5px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: 0;
      }
      /* 槽位 hover 浮窗：替代原生 title 提示。挂在 .h3-prompt-editor-tools 内做绝对定位，
         和删除角标同一层级 —— 随节点一起被画布缩放，字号观感与按钮一致。
         挂槽位组内会被它的 overflow 裁掉；挂 wrap 外则会脱离节点缩放。
         ::after 是旋转 45° 的小方块，做成指向按钮的小三角。 */
      .h3-prompt-slot-tip {
        position: absolute; left: -9999px; top: -9999px; z-index: 5;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
        max-width: 220px; padding: 4px 7px; box-sizing: border-box;
        border: 1px solid rgba(255,255,255,.16); border-radius: 6px;
        background: rgba(28,30,36,.98); box-shadow: 0 8px 20px rgba(0,0,0,.55);
        color: rgba(255,255,255,.95); opacity: 0; visibility: hidden; pointer-events: none;
        font: 600 11px/1.3 system-ui, "Segoe UI", sans-serif; letter-spacing: 0; white-space: nowrap;
        transition: opacity .1s ease;
      }
      .h3-prompt-slot-tip::after {
        content: ""; position: absolute; left: var(--h3-tip-arrow-x, 50%); bottom: -4px;
        width: 7px; height: 7px; margin-left: -3.5px; box-sizing: border-box; transform: rotate(45deg);
        background: rgba(28,30,36,.98);
        border-right: 1px solid rgba(255,255,255,.16); border-bottom: 1px solid rgba(255,255,255,.16);
        border-bottom-right-radius: 2px;
      }
      /* 上方放不下、翻到按钮下面时，箭头反过来朝上。 */
      .h3-prompt-slot-tip.is-below::after {
        bottom: auto; top: -4px; border-right: 0; border-bottom: 0;
        border-left: 1px solid rgba(255,255,255,.16); border-top: 1px solid rgba(255,255,255,.16);
        border-radius: 2px 0 0 0;
      }
      /* 贴顶摆放（节点太矮）时没有缝可以放箭头，直接收起来。 */
      .h3-prompt-slot-tip.is-flush::after { display: none; }
      /* 找不到工具条时（理论上不会发生）退回视口定位。 */
      .h3-prompt-slot-tip.is-fixed { position: fixed; z-index: 10086; }
      /* [实验] 拖动时挂在插入光标上的槽名浮窗：外壳、字号、内边距、宽度算法、箭头全和悬停浮窗同一套。
         差别只有两点：① 不挂在节点里（is-fixed 走视口坐标，层级要高过画布内容）；
         ② 节点 DOM 跟着画布缩放，视口坐标不缩放，所以 JS 会补一个 scale()（见 promptSlotDragTipScale），
            缩放原点必须在左上角，否则缩放后 left/top 的定位点会漂。 */
      .h3-prompt-slot-tip.is-following { z-index: 10087; transform-origin: left top; }
      .h3-prompt-slot-tip.is-visible { opacity: 1; visibility: visible; }
      .h3-prompt-slot-tip-main { max-width: 204px; overflow: hidden; text-overflow: ellipsis; text-align: center; }
      .h3-prompt-slot-tip-sub { max-width: 204px; overflow: hidden; text-overflow: ellipsis; text-align: center; color: rgba(255,255,255,.55); font-size: 10px; font-weight: 500; }
      /* 可交互浮窗：标题居中，宽度由 JS 按名字长度算好塞进来，点一下就能改。
         pointer-events 必须在这里再写一次 auto —— 上面 .h3-prompt-editor-tools > * 的 auto
         和下面 .h3-prompt-slot-tip 自己的 none 特异性相同、后者靠后，光靠父级规则浮窗永远收不到指针。 */
      .h3-prompt-slot-tip.is-interactive { cursor: text; pointer-events: auto; }
      /* 一行三段：[序号 15px][名字 flex][删除 15px]，左右对称所以名字正好居中。
         整块浮窗的宽度由 JS 按三段总宽算好塞到 .h3-prompt-slot-tip 上，跟着名字长度伸缩。 */
      .h3-prompt-slot-tip-row { display: flex; align-items: center; gap: 4px; width: 100%; }
      .h3-prompt-slot-tip-seq {
        flex: 0 0 15px; width: 15px; text-align: center; user-select: none; pointer-events: none;
        color: rgba(255,255,255,.42); font: 500 9px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: 0;
      }
      .h3-prompt-slot-tip-remove {
        appearance: none; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 15px;
        position: relative; z-index: 1;
        width: 15px; height: 15px; padding: 0; margin: 0; border: 0; border-radius: 50%; outline: none;
        background: rgba(255,255,255,.07); color: rgba(255,255,255,.6); cursor: pointer; user-select: none;
        line-height: 0;
        transition: background-color .12s ease, color .12s ease, box-shadow .12s ease, transform .12s ease;
      }
      /* × 是 SVG（两条 45° 对称线），居中由几何保证，不受字体基线与行高影响。
         上膛后 × 隐去，由绝对定位的"删除"标签接管视觉。 */
      .h3-prompt-slot-tip-remove-icon { display: none; flex: 0 0 auto; pointer-events: none; }
      .h3-prompt-slot-tip-remove:not(.is-confirming) .h3-prompt-slot-tip-remove-icon.is-cross { display: block; }
      .h3-prompt-slot-tip-remove:hover { background: rgba(214,52,52,.92); color: #fff; }
      /* 上膛态的"删除"标签：绝对定位贴住按钮右缘、向左长出去，盖在名字框上层。
         它不占 row 的位置 —— 浮窗宽度是按 15px 删除格算死的，标签若参与排版会把整窗撑开。 */
      /* 文字位置：和工具条按钮同一条光学线 —— 顶 1px、底 0，行盒中心比几何中心低 0.5px。
         2px 会压到 9.5px（偏低）、上下对称 1px 会到 8.5px（偏高），1/0 正好取中。 */
      .h3-prompt-slot-tip-remove-label {
        display: none; position: absolute; right: 0; top: 50%; z-index: 2;
        height: 17px; padding: 1px 7px 0; box-sizing: border-box;
        align-items: center; justify-content: center; border-radius: 9px;
        background: #e03434; color: #fff;
        box-shadow: 0 0 0 2px rgba(224,52,52,.28), 0 3px 10px rgba(0,0,0,.5);
        font: 600 9px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: 0; white-space: nowrap;
        transform: translateY(-50%);
      }
      /* 标签是按钮的子节点，点它就等于点按钮 —— 第二下点在"删除"两字上也能删。 */
      .h3-prompt-slot-tip-remove.is-confirming .h3-prompt-slot-tip-remove-label { display: inline-flex; }
      /* 第一下"上膛"：留一块红底当锚点（被标签完全盖住，防边缘露缝）+ 从按钮位置弹开。 */
      .h3-prompt-slot-tip-remove.is-confirming {
        background: #e03434; color: #fff;
        box-shadow: none; transform: none;
        animation: h3-tip-remove-armed .22s ease;
      }
      @keyframes h3-tip-remove-armed {
        0% { transform: scale(.86); }
        60% { transform: scale(1.05); }
        100% { transform: scale(1); }
      }
      .h3-prompt-slot-tip-input {
        flex: 1 1 0; min-width: 0; width: auto; height: 17px; padding: 0 3px; box-sizing: border-box;
        border: 1px solid transparent; border-radius: 4px; outline: none;
        background: transparent; color: rgba(255,255,255,.96); text-align: center; text-overflow: ellipsis;
        font: 600 11px/1 system-ui, "Segoe UI", sans-serif; letter-spacing: 0;
        transition: background-color .12s ease, border-color .12s ease;
      }
      .h3-prompt-slot-tip-input::placeholder { color: rgba(255,255,255,.45); font-weight: 500; }
      .h3-prompt-slot-tip-input:hover { background: rgba(255,255,255,.07); border-color: rgba(255,255,255,.14); }
      .h3-prompt-slot-tip-input:focus { background: rgba(255,255,255,.1); border-color: rgba(0,226,187,.5); cursor: text; }
      .h3-prompt-editor-tool {
        appearance: none; display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 17px; padding: 1.5px 0 0; box-sizing: border-box;
        border: 1px solid transparent; border-radius: 4px; outline: none; background: transparent; box-shadow: none;
        color: var(--h3-native-widget-text, rgba(255,255,255,.78)); opacity: .34; cursor: pointer; user-select: none;
        font: 600 8.5px/1 Consolas, "Courier New", monospace; letter-spacing: -.4px; transition: opacity .12s ease, background-color .12s ease, border-color .12s ease, color .12s ease;
      }
      .h3-prompt-editor-tool:hover, .h3-prompt-editor-tool:focus-visible {
        opacity: .62; background: rgba(255,255,255,.045); border-color: rgba(255,255,255,.1);
      }
      .h3-prompt-editor-tool.is-active {
        opacity: .5; color: rgba(190,255,244,.88); background: rgba(0,226,187,.04); border-color: rgba(0,226,187,.12);
      }
      .h3-prompt-editor-tool.is-configured { opacity: .46; }
      .h3-prompt-editor-tool.is-loading { opacity: .64; animation: h3-prompt-tool-pulse .8s ease-in-out infinite alternate; }
      .h3-prompt-editor-tool:disabled, .h3-prompt-editor-tool.is-external { opacity: .16; cursor: not-allowed; pointer-events: none; }
      @keyframes h3-prompt-tool-pulse { from { transform: scale(.88); } to { transform: scale(1.06); } }
      .h3-mention-chip {
        display: inline; max-width: 150px; margin: 0 1px; padding: 0; vertical-align: baseline; border: 0; border-radius: 0;
        background: transparent; color: rgba(0,226,187,.98); font-family: inherit; font-size: var(--h3-prompt-text-size, 12px);
        font-weight: 400; line-height: inherit; letter-spacing: 0; user-select: text; cursor: text;
      }
      .h3-mention-chip.is-unresolved { color: #ff9b9b; text-decoration: underline wavy rgba(255,110,110,.86); text-decoration-thickness: 1px; }
      .h3-mention-chip.is-disabled { opacity:.5; text-decoration:line-through; }
      .h3-mention-chip-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: baseline; }
      .h3-dialogue-block {
        display: inline; margin: 0 1px; padding: 2px 4px; vertical-align: 1px; border: 0; border-radius: 4px;
        background: rgba(0,226,187,.14); color: rgba(190,255,244,.98); font-family: Consolas, "Courier New", monospace; font-size: var(--h3-prompt-text-size, 12px);
        box-shadow: inset 0 0 0 1px rgba(0,226,187,.16); font-weight: 400; line-height: calc(1em + 6px); letter-spacing: 0; white-space: pre-wrap;
        -webkit-box-decoration-break: clone; box-decoration-break: clone; user-select: text; cursor: text; outline: none;
      }
      .h3-dialogue-block:focus { background: rgba(0,226,187,.19); box-shadow: inset 0 0 0 1px rgba(0,226,187,.26); }
      .h3-mention-chip-thumb { display: inline-block; width: 16px; height: 16px; margin-right: 2px; object-fit: cover; border-radius: 3px; vertical-align: -2px; background: rgba(255,255,255,.12); user-select: none; }
      .h3-mention-chip-thumb.is-image, .h3-mention-menu-thumb.is-image { background: #5aa9f0; }
      .h3-mention-chip-thumb.is-video, .h3-mention-menu-thumb.is-video { position: relative; background: linear-gradient(135deg, #1557b8, #49b6ff); }
      .h3-mention-chip-thumb.is-video::after {
        content: ""; position: absolute; left: 6px; top: 4px; border-left: 6px solid rgba(255,255,255,.9); border-top: 4px solid transparent; border-bottom: 4px solid transparent;
      }
      .h3-mention-menu-thumb.is-video::after {
        content: ""; position: absolute; left: 13px; top: 10px; border-left: 10px solid rgba(255,255,255,.9); border-top: 7px solid transparent; border-bottom: 7px solid transparent;
      }
      .h3-mention-menu {
        position: fixed; z-index: 10080; width: 198px; min-width: 198px; max-width: 198px; max-height: 360px; overflow: auto; padding: 5px;
        border: 1px solid var(--h3-native-widget-outline, rgba(255,255,255,.16)); border-radius: 8px;
        background: var(--h3-native-menu-bg, rgba(28,28,28,.98)); box-shadow: 0 16px 38px rgba(0,0,0,.42);
        color: var(--h3-native-widget-text, rgba(255,255,255,.94)); font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .h3-mention-menu-title { padding: 6px 8px 7px; color: var(--h3-native-widget-muted, rgba(255,255,255,.62)); font-size: 12px; }
      .h3-mention-menu-empty { padding: 9px 10px; color: var(--h3-native-widget-muted, rgba(255,255,255,.62)); font-size: 12px; }
      .h3-mention-menu-item { display: grid; grid-template-columns: 38px minmax(0,1fr); gap: 8px; align-items: center; min-height: 42px; padding: 4px 7px; border-radius: 6px; cursor: pointer; }
      .h3-mention-menu-item.is-active, .h3-mention-menu-item:hover { background: rgba(160,255,178,.15); }
      .h3-mention-menu-thumb { display: block; width: 36px; height: 36px; object-fit: cover; border-radius: 5px; background: rgba(255,255,255,.1); }
      .h3-mention-menu-main { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 700; }
      .h3-mention-menu-detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px; color: var(--h3-native-widget-muted, rgba(255,255,255,.55)); font-size: 11px; }
      .h3-optimizer-settings-overlay {
        --h3-settings-bg-base: #1c1e23; --h3-settings-bg-surface: #26282e; --h3-settings-bg-hover: #31343c; --h3-settings-text: #e3e3e3;
        --h3-settings-muted: #a8adb8; --h3-settings-border: rgba(255,255,255,.12); --h3-settings-border-light: rgba(255,255,255,.18);
        --h3-settings-accent: #a8c7fa; --h3-settings-accent-dark: #041e49;
        position: fixed; inset: 0; z-index: 10090; display: flex; align-items: center; justify-content: center; padding: 16px;
        box-sizing: border-box; background: rgba(0,0,0,.58); color: var(--h3-settings-text);
        /* Prefer one Windows UI font for both Latin and Chinese glyphs so the
           modal does not mix Segoe UI with a visually heavier fallback font. */
        font-family: "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .h3-optimizer-settings-dialog {
        width: min(440px, calc(100vw - 32px)); max-height: calc(100vh - 32px); box-sizing: border-box; overflow: auto; border: 1px solid rgba(255,255,255,.15); border-radius: 16px;
        background: var(--h3-settings-bg-base); color: var(--h3-settings-text); box-shadow: 0 24px 64px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.05);
      }
      .h3-optimizer-settings-header { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 20px 12px; border-bottom: 1px solid var(--h3-settings-border); }
      .h3-optimizer-settings-title { min-width: 0; color: var(--h3-settings-text); font-size: 17px; font-weight: 500; line-height: 1.35; letter-spacing: 0; }
      .h3-optimizer-settings-header-actions { display: flex; align-items: center; gap: 2px; flex: 0 0 auto; }
      .h3-optimizer-settings-close {
        appearance: none; width: 28px; height: 28px; flex: 0 0 28px; padding: 0; border: 1px solid transparent; border-radius: 8px; background: transparent;
        color: rgba(227,227,227,.56); cursor: pointer; font: inherit; font-size: 17px; font-weight: 500; line-height: 1; transition: background .2s, border-color .2s, color .2s;
      }
      .h3-optimizer-settings-close:hover, .h3-optimizer-settings-close:focus-visible { border-color: rgba(168,199,250,.32); background: rgba(168,199,250,.1); color: #dce7fa; outline: none; }
      .h3-optimizer-settings-form { display: grid; gap: 10px; padding: 14px 20px 12px; }
      .h3-optimizer-settings-pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; min-width: 0; }
      .h3-optimizer-settings-row { display: flex; flex-direction: column; align-items: stretch; gap: 5px; min-height: 0; }
      .h3-optimizer-settings-label { color: #b1b5be; font-size: 13px; font-weight: 400; line-height: 1.4; }
      .h3-optimizer-settings-check[hidden] { display: none !important; }
      .h3-optimizer-settings-control {
        width: 100%; min-width: 0; box-sizing: border-box; height: 34px; padding: 7px 12px; border: 1px solid var(--h3-settings-border); border-radius: 8px;
        background: var(--h3-settings-bg-base); color: var(--h3-settings-text); outline: none; font: inherit; font-size: 14px; font-weight: 400; line-height: 1.35; transition: border-color .2s, background .2s, box-shadow .2s;
      }
      .h3-optimizer-settings-control:hover { border-color: var(--h3-settings-border-light); }
      .h3-optimizer-settings-control:focus, .h3-optimizer-settings-control.is-open { border-color: var(--h3-settings-accent); background: #1a1b1e; box-shadow: none; }
      .h3-optimizer-settings-select-wrap { position: relative; min-width: 0; width: 100%; user-select: none; }
      .h3-optimizer-settings-select { display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left; cursor: pointer; }
      .h3-optimizer-settings-select-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .h3-optimizer-settings-select-chevron { width: 8px; height: 8px; flex: 0 0 8px; margin: -4px 3px 0 0; border-right: 1.5px solid var(--h3-settings-muted); border-bottom: 1.5px solid var(--h3-settings-muted); transform: rotate(45deg); transition: transform .15s ease-out, border-color .15s ease-out; }
      .h3-optimizer-settings-select:hover .h3-optimizer-settings-select-chevron, .h3-optimizer-settings-select.is-open .h3-optimizer-settings-select-chevron { border-color: var(--h3-settings-text); }
      .h3-optimizer-settings-select.is-open .h3-optimizer-settings-select-chevron { transform: rotate(225deg) translate(-1px, -1px); }
      .h3-optimizer-settings-select-menu {
        position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 100; overflow: hidden; padding: 6px; border: 1px solid rgba(255,255,255,.08); border-radius: 12px;
        background: rgba(38,40,46,.96); backdrop-filter: blur(12px); box-shadow: 0 12px 32px rgba(0,0,0,.6); opacity: 1; transform: translateY(0);
      }
      .h3-optimizer-settings-select-option {
        display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 32px; padding: 6px 10px; border: 0; border-radius: 7px; background: transparent;
        color: var(--h3-settings-text); cursor: pointer; font: inherit; font-size: 14px; line-height: 1.25; text-align: left; transition: background .12s, color .12s;
      }
      .h3-optimizer-settings-select-option:hover { background: rgba(255,255,255,.06); }
      .h3-optimizer-settings-select-option.is-selected { background: rgba(168,199,250,.1); color: var(--h3-settings-accent); font-weight: 500; }
      .h3-optimizer-settings-select-option.is-selected::after { content: "\\2713"; margin-left: auto; color: currentColor; font-size: 14px; }
      .h3-optimizer-settings-check { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 26px; color: var(--h3-settings-muted); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
      .h3-optimizer-settings-switch { position: relative; display: inline-block; width: 40px; height: 22px; flex: 0 0 40px; padding: 0; border: 0; background: transparent; cursor: pointer; }
      .h3-optimizer-settings-switch-track { position: absolute; inset: 0; display: block; border: 1px solid rgba(255,255,255,.1); border-radius: 22px; background: #22252a; transition: background-color .2s, border-color .2s; }
      .h3-optimizer-settings-switch-thumb { position: absolute; left: 3px; bottom: 3px; width: 16px; height: 16px; border-radius: 50%; background: #747a83; box-shadow: 0 1px 3px rgba(0,0,0,.32); transition: transform .2s, background-color .2s; }
      .h3-optimizer-settings-switch.is-on .h3-optimizer-settings-switch-track { border-color: rgba(255,255,255,.17); background: #30343a; }
      .h3-optimizer-settings-switch.is-on .h3-optimizer-settings-switch-thumb { background: #969ca5; }
      .h3-optimizer-settings-switch.is-on .h3-optimizer-settings-switch-thumb { transform: translateX(18px); }
      .h3-optimizer-settings-switch:focus-visible { outline: 2px solid var(--h3-settings-accent); outline-offset: 3px; border-radius: 12px; }
      .h3-optimizer-settings-error { margin: -3px 20px 2px; color: #f28b82; font-size: 12px; line-height: 1.5; }
      .h3-optimizer-settings-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 0 20px 14px; }
      .h3-optimizer-settings-button {
        appearance: none; min-width: 76px; height: 34px; padding: 0 14px; border: 1px solid rgba(255,255,255,.1); border-radius: 9px; cursor: pointer; font: inherit; font-size: 13px; font-weight: 500; transition: all .2s cubic-bezier(.2,0,0,1);
      }
      .h3-optimizer-settings-button.is-secondary { background: rgba(255,255,255,.05); color: var(--h3-settings-text); }
      .h3-optimizer-settings-button.is-secondary:hover, .h3-optimizer-settings-button.is-secondary:focus-visible { background: rgba(255,255,255,.1); border-color: rgba(255,255,255,.2); color: var(--h3-settings-text); outline: none; transform: translateY(-1px); }
      .h3-optimizer-settings-button.is-primary { border-color: rgba(255,255,255,.16); background: rgba(255,255,255,.07); color: var(--h3-settings-text); font-weight: 600; box-shadow: inset 0 1px 0 rgba(255,255,255,.06); }
      .h3-optimizer-settings-button.is-primary:hover, .h3-optimizer-settings-button.is-primary:focus-visible { border-color: rgba(168,199,250,.5); background: rgba(168,199,250,.16); color: #dce7fa; outline: none; transform: translateY(-1px); box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 4px 12px rgba(168,199,250,.08); }
      .h3-optimizer-settings-button.is-header { min-width: 0; width: auto; height: 28px; padding: 0 9px; border-color: transparent; border-radius: 8px; background: transparent; color: rgba(227,227,227,.56); font-size: 12px; font-weight: 500; box-shadow: none; }
      .h3-optimizer-settings-button.is-header:hover, .h3-optimizer-settings-button.is-header:focus-visible { border-color: rgba(168,199,250,.32); background: rgba(168,199,250,.1); color: #dce7fa; outline: none; transform: none; box-shadow: none; }
      .h3-optimizer-settings-button:disabled { cursor: wait; opacity: .52; filter: none; }
      @media (max-width: 520px) {
        .h3-optimizer-settings-pair { grid-template-columns: minmax(0, 1fr); }
      }
    `;
    document.head.append(style);
}

app.registerExtension({
    name: "MiniMaxH3Easy",
    setup() {
        install();
    },
    beforeConfigureGraph() {
        mediaLoaderGraphConfiguring = true;
    },
    afterConfigureGraph() {
        mediaLoaderGraphConfiguring = false;
        refreshMediaLoaderPreviews();
    },
    afterLoadGraph() {
        mediaLoaderGraphConfiguring = false;
        refreshMediaLoaderPreviews();
    },
    onGraphLoadError() {
        mediaLoaderGraphConfiguring = false;
    },
    beforeRegisterNodeDef(nodeType, nodeData) {
        localizeNodeDefinition(nodeData);
        installMediaSourceNode(nodeType, nodeData);
        installLoaderNode(nodeType, nodeData);
        installAdapterNode(nodeType, nodeData);
        installMediaLoaderNode(nodeType, nodeData);
        installMediaBridgeNode(nodeType, nodeData);
        installMediaSplitterNode(nodeType, nodeData);
        installOutputNode(nodeType, nodeData);
        installEasySamplerNode(nodeType, nodeData);
        installSelfLiftStrategyNode(nodeType, nodeData);
        installSegmentRefineNode(nodeType, nodeData);
        installSegmentSampleSetupNode(nodeType, nodeData);
        installSegmentStepNode(nodeType, nodeData);
        installSegmentCollectNode(nodeType, nodeData);
        installNode(nodeType, nodeData);
    },
});
