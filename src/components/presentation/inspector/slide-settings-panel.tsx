"use client";

import type { JSX } from "react";

import type { NodeSourceMetadata, SlideNode } from "@/lib/presentation/schema";
import type { StylePatch } from "@/lib/presentation/style-schema";

import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import {
  EDITOR_FIELD_STACK_CLASS,
  EDITOR_PROPERTY_ROW_CLASS,
  editorActionClass,
  EditorColorField,
  editorControlClass,
} from "./editor-primitives";
import { editableFillColor, fillColorPatch } from "./local-style-panel";

const BACKGROUND_TYPE_OPTIONS: readonly SelectMenuOption[] = [
  { value: "solid", label: "Solid" },
  { value: "linearGradient", label: "Linear gradient" },
  { value: "radialGradient", label: "Radial gradient" },
  { value: "image", label: "Image asset" },
];

export interface SlideSettingsPanelProps {
  slide: SlideNode;
  onUpdateSlide: (patch: { name?: string; notes?: string }) => void;
  onUpdateSource: (source: NodeSourceMetadata | undefined) => void;
  onUpdateLocalStyle: (patch: StylePatch) => void;
  onResetLocalStyle: () => void;
  assetResolver?: (assetId: string) => string | undefined;
  onUploadBackgroundImage?: () => void;
}

export function slideBackgroundColor(slide: SlideNode) {
  return editableFillColor(slide.localStyle?.slide?.background) ?? "#ffffff";
}

export function slideBackgroundSecondaryColor(slide: SlideNode) {
  const background = slide.localStyle?.slide?.background;
  return background?.type === "linearGradient"
    ? (background.stops?.at(-1)?.color ?? background.to ?? "#f3f4f6")
    : background?.type === "radialGradient"
      ? (background.stops?.at(-1)?.color ?? background.outer ?? "#f3f4f6")
      : "#f3f4f6";
}

export function slideBackgroundAssetId(slide: SlideNode): string {
  const background = slide.localStyle?.slide?.background;
  return background?.type === "image" ? (background.assetId ?? "") : "";
}

export function slideBackgroundPreviewAsset(
  slide: SlideNode,
  assetResolver?: (assetId: string) => string | undefined,
): string | undefined {
  const assetId = slideBackgroundAssetId(slide);
  if (!assetId || !assetResolver) return undefined;
  return assetResolver(assetId);
}

export function slideAccentColor(slide: SlideNode): string {
  return typeof slide.localStyle?.slide?.accent === "string"
    ? slide.localStyle.slide.accent
    : "#ffffff";
}

export function slideSourceWithPatch(
  slide: SlideNode,
  patch: Partial<NodeSourceMetadata>,
): NodeSourceMetadata {
  return {
    documentId: slide.source?.documentId ?? "",
    blockId: slide.source?.blockId ?? "",
    ...(slide.source?.blockKind ? { blockKind: slide.source.blockKind } : {}),
    ...(slide.source?.contentHash
      ? { contentHash: slide.source.contentHash }
      : {}),
    ...(slide.source?.blockRevision
      ? { blockRevision: slide.source.blockRevision }
      : {}),
    ...(slide.source?.linkedAt ? { linkedAt: slide.source.linkedAt } : {}),
    ...(slide.source?.display ? { display: slide.source.display } : {}),
    ...(slide.source?.refresh ? { refresh: slide.source.refresh } : {}),
    ...(slide.source?.unlinked ? { unlinked: slide.source.unlinked } : {}),
    ...patch,
  };
}

export function slideBackgroundPatchForType(
  slide: SlideNode,
  type: string,
): StylePatch {
  if (type === "linearGradient") {
    return {
      slide: {
        background: {
          type: "linearGradient",
          from: slideBackgroundColor(slide),
          to: slideBackgroundSecondaryColor(slide),
          angle: 135,
        },
      },
    };
  }
  if (type === "radialGradient") {
    return {
      slide: {
        background: {
          type: "radialGradient",
          inner: slideBackgroundColor(slide),
          outer: slideBackgroundSecondaryColor(slide),
        },
      },
    };
  }
  if (type === "image") {
    return {
      slide: {
        background: {
          type: "image",
          assetId: slideBackgroundAssetId(slide),
          opacity: 1,
        },
      },
    };
  }
  return {
    slide: {
      background: {
        type: "solid",
        color: slideBackgroundColor(slide),
      },
    },
  };
}

export function slideBackgroundColorPatch(
  slide: SlideNode,
  color: string,
): StylePatch {
  return {
    slide: {
      background: fillColorPatch(slide.localStyle?.slide?.background, color),
    },
  };
}

export function slideBackgroundSecondaryColorPatch(
  slide: SlideNode,
  color: string,
): StylePatch {
  const background = slide.localStyle?.slide?.background;
  const stops =
    background && "stops" in background && background.stops?.length
      ? {
          stops: background.stops.map((stop, index, all) =>
            index === all.length - 1 ? { ...stop, color } : stop,
          ),
        }
      : {};
  if (background?.type === "linearGradient") {
    return { slide: { background: { ...background, to: color, ...stops } } };
  }
  if (background?.type === "radialGradient") {
    return { slide: { background: { ...background, outer: color, ...stops } } };
  }
  return {};
}

export function SlideSettingsPanel({
  slide,
  onUpdateSlide,
  onUpdateSource,
  onUpdateLocalStyle,
  onResetLocalStyle,
  assetResolver,
  onUploadBackgroundImage,
}: SlideSettingsPanelProps): JSX.Element {
  const backgroundAssetId = slideBackgroundAssetId(slide);
  const backgroundPreviewAsset = slideBackgroundPreviewAsset(
    slide,
    assetResolver,
  );
  const hasBackgroundAssetId = backgroundAssetId.trim().length > 0;
  const background = slide.localStyle?.slide?.background;
  const backgroundColor = editableFillColor(background);
  const secondaryColor =
    background?.type === "linearGradient"
      ? (background.stops?.at(-1)?.color ?? background.to)
      : background?.type === "radialGradient"
        ? (background.stops?.at(-1)?.color ?? background.outer)
        : undefined;

  function updateSource(patch: Partial<NodeSourceMetadata>) {
    onUpdateSource(slideSourceWithPatch(slide, patch));
  }

  return (
    <section className="flex flex-col gap-2 px-2.5 py-1.5">
      <h4 className="text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
        Slide
      </h4>
      <label className={EDITOR_FIELD_STACK_CLASS}>
        Name
        <input
          value={slide.name ?? ""}
          onChange={(event) =>
            onUpdateSlide({ name: event.currentTarget.value })
          }
          className={editorControlClass("py-1.5")}
        />
      </label>
      <label className={EDITOR_FIELD_STACK_CLASS}>
        Notes
        <textarea
          value={slide.notes ?? ""}
          rows={4}
          onChange={(event) =>
            onUpdateSlide({ notes: event.currentTarget.value })
          }
          className={editorControlClass("min-h-20 py-1.5")}
        />
      </label>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className={EDITOR_PROPERTY_ROW_CLASS}>
            Background type
            <SelectMenu
              aria-label="Background type"
              variant="flat"
              value={slide.localStyle?.slide?.background?.type ?? "solid"}
              options={BACKGROUND_TYPE_OPTIONS}
              onChange={(next) => {
                onUpdateLocalStyle(slideBackgroundPatchForType(slide, next));
              }}
            />
          </div>
          {slide.localStyle?.slide?.background?.type === "image" ? (
            <>
              <div className="overflow-hidden rounded-ds-sm bg-ds-surface-sunken">
                {backgroundPreviewAsset ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={backgroundPreviewAsset}
                    alt={`${slide.name ?? "Slide"} background preview`}
                    className="h-24 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-24 items-center justify-center px-2 text-center text-xs text-ds-text-muted">
                    {hasBackgroundAssetId
                      ? "Missing image asset"
                      : "No background image selected"}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onUploadBackgroundImage}
                  disabled={onUploadBackgroundImage === undefined}
                  className={editorActionClass()}
                >
                  {hasBackgroundAssetId ? "Replace image" : "Upload image"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLocalStyle({
                      slide: {
                        background: {
                          type: "solid",
                          color: slideBackgroundColor(slide),
                        },
                      },
                    })
                  }
                  disabled={!hasBackgroundAssetId}
                  className={editorActionClass()}
                >
                  Clear image
                </button>
              </div>
              <label className="flex flex-col gap-1 text-[11px] text-ds-text-muted">
                Asset id (advanced)
                <input
                  value={backgroundAssetId}
                  onChange={(event) =>
                    onUpdateLocalStyle({
                      slide: {
                        background: {
                          type: "image",
                          assetId: event.currentTarget.value,
                          opacity: 1,
                        },
                      },
                    })
                  }
                  className={editorControlClass("py-1.5")}
                />
              </label>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <EditorColorField
                label="Background"
                targetKey={`${slide.id}:${background?.type ?? "solid"}:${background && "stops" in background ? (background.stops?.[0]?.offsetPct ?? "") : ""}`}
                value={backgroundColor ?? slideBackgroundColor(slide)}
                disabled={Boolean(background && backgroundColor === undefined)}
                valueLabel={
                  background && backgroundColor === undefined
                    ? "No editable color stop"
                    : undefined
                }
                onChange={(value) => {
                  onUpdateLocalStyle(slideBackgroundColorPatch(slide, value));
                }}
              />
              <EditorColorField
                label="Gradient end"
                targetKey={`${slide.id}:${background?.type}:${background && "stops" in background ? (background.stops?.at(-1)?.offsetPct ?? "") : ""}`}
                value={secondaryColor ?? slideBackgroundSecondaryColor(slide)}
                disabled={
                  background?.type !== "linearGradient" &&
                  background?.type !== "radialGradient"
                }
                onChange={(value) => {
                  onUpdateLocalStyle(
                    slideBackgroundSecondaryColorPatch(slide, value),
                  );
                }}
              />
            </div>
          )}
          <EditorColorField
            label="Accent override"
            targetKey={slide.id}
            value={slide.localStyle?.slide?.accent ?? slideAccentColor(slide)}
            onChange={(value) =>
              onUpdateLocalStyle({
                slide: { accent: value },
              })
            }
          />
        </div>
        <button
          type="button"
          onClick={onResetLocalStyle}
          className={editorActionClass("self-end")}
        >
          Reset
        </button>
      </div>
      <div className="my-1 h-px bg-ds-border-subtle" aria-hidden="true" />
      <label className={EDITOR_FIELD_STACK_CLASS}>
        Source document
        <input
          value={slide.source?.documentId ?? ""}
          onChange={(event) =>
            updateSource({ documentId: event.currentTarget.value })
          }
          className={editorControlClass("py-1.5")}
        />
      </label>
      <label className={EDITOR_FIELD_STACK_CLASS}>
        Source block
        <input
          value={slide.source?.blockId ?? ""}
          onChange={(event) =>
            updateSource({ blockId: event.currentTarget.value })
          }
          className={editorControlClass("py-1.5")}
        />
      </label>
      {slide.source ? (
        <button
          type="button"
          onClick={() => onUpdateSource(undefined)}
          className={editorActionClass("self-start")}
        >
          Clear source
        </button>
      ) : null}
    </section>
  );
}
