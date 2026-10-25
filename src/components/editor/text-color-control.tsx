"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useRef } from "react";

import { ColorPicker } from "@/components/ui/color-picker";
import type { UILayer } from "@/components/ui/tokens";
import { captureTextColorEdit } from "@/lib/lexical/tool-mutations";
import type { EditorTool } from "@/lib/lexical/tool-types";

export function TextColorControl({
  tool,
  active,
  value,
  layer,
  onOpenChange,
}: {
  tool: EditorTool;
  active: boolean;
  value: string;
  layer?: UILayer;
  onOpenChange?: (open: boolean) => void;
}) {
  const [editor] = useLexicalComposerContext();
  const editRef = useRef<ReturnType<typeof captureTextColorEdit>>(null);
  const committedRef = useRef(false);
  const Icon = tool.icon;
  return (
    <ColorPicker
      color={value}
      active={active}
      aria-label={tool.label}
      size="sm"
      layer={layer}
      icon={Icon ? <Icon aria-hidden="true" className="h-4 w-4" /> : undefined}
      disabled={!editor.isEditable() || !tool.apply}
      preserveSelection
      onOpenChange={(open) => {
        if (open) {
          editRef.current = tool.apply
            ? captureTextColorEdit(editor, tool.apply)
            : null;
          committedRef.current = false;
        } else {
          const restore = committedRef.current || editRef.current?.restore();
          editRef.current = null;
          if (restore)
            queueMicrotask(() => {
              if (editor.getRootElement()?.isConnected) editor.focus();
            });
        }
        onOpenChange?.(open);
      }}
      onCommit={(next) => {
        const committed = editRef.current?.commit(next) ?? false;
        committedRef.current = committed;
        return committed;
      }}
      onReset={() => {
        const committed = editRef.current?.commit(null) ?? false;
        committedRef.current = committed;
        return committed;
      }}
      resetLabel="Default (none)"
    />
  );
}
