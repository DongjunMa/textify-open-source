// Textify — Main (TypeScript)
// UX: 실행 → [확인] → 로딩 → 결과
figma.showUI(__html__, { width: 520, height: 640 });

let selectionStatusVersion = 0;

async function reportSelectionStatus(): Promise<void> {
  const token = ++selectionStatusVersion;
  try {
    const selection = figma.currentPage.selection;
    const selectionCount = selection ? selection.length : 0;
    if (token === selectionStatusVersion) {
      postToUi({
        type: "SELECTION_STATUS",
        selectionCount,
        imageCount: selectionCount
      });
    }
  } catch (error) {
    console.warn("Textify: reportSelectionStatus failed", error);
    if (token === selectionStatusVersion) {
      postToUi({ type: "SELECTION_STATUS", selectionCount: 0, imageCount: 0 });
    }
  }
}

void reportSelectionStatus();
figma.on("selectionchange", () => {
  void reportSelectionStatus();
});

type UiToPluginMessage =
  | { type: "CONFIRM_SELECTION" }
  | { type: "INSERT_TEXT"; text: string }
  | { type: "REQUEST_SELECTION_STATUS" }
  | { type: "CLOSE" };

type PluginToUiMessage =
  | { type: "NO_IMAGE"; reason: "NO_SELECTION" | "NO_EXTRACTABLE_IMAGE" }
  | { type: "INIT_ERROR"; message: string }
  | { type: "START_OCR"; images: Uint8Array[] }
  | { type: "SELECTION_STATUS"; selectionCount: number; imageCount: number };

function postToUi(message: PluginToUiMessage) {
  figma.ui.postMessage(message);
}

async function collectImageBytes(nodes: readonly SceneNode[]): Promise<Uint8Array[]> {
  const bytesList: Uint8Array[] = [];
  const seen = new Set<string>();

  const remember = (bytes: Uint8Array) => {
    const fingerprint = createFingerprint(bytes);
    if (seen.has(fingerprint)) {
      return;
    }
    seen.add(fingerprint);
    bytesList.push(bytes);
  };

  async function visit(node: SceneNode): Promise<void> {
    let exported = false;
    if ("exportAsync" in node && typeof (node as ExportMixin).exportAsync === "function") {
      try {
        const bytes = await (node as ExportMixin).exportAsync({
          format: "PNG",
          constraint: { type: "SCALE", value: 2 }
        });
        if (bytes) {
          remember(bytes);
          exported = true;
        }
      } catch (error) {
        console.warn("Textify: exportAsync failed", error);
      }
    }

    if (!exported && "fills" in node && Array.isArray((node as GeometryMixin).fills)) {
      for (const fill of (node as GeometryMixin).fills as ReadonlyArray<Paint>) {
        if (fill && fill.type === "IMAGE" && fill.imageHash) {
          try {
            const bytes = await figma.getImageByHash(fill.imageHash).getBytesAsync();
            if (bytes) {
              remember(bytes);
              break;
            }
          } catch (error) {
            console.warn("Textify: getImageByHash failed", error);
          }
        }
      }
    }

    if ("children" in node && Array.isArray((node as ChildrenMixin).children)) {
      for (const child of (node as ChildrenMixin).children) {
        try {
          await visit(child as SceneNode);
        } catch (error) {
          console.warn("Textify: visit child failed", error);
        }
      }
    }
  }

  for (const node of nodes) {
    try {
      await visit(node);
    } catch (error) {
      console.warn("Textify: visit selection failed", error);
    }
  }

  return bytesList;
}

async function handleInsertText(text: string) {
  const normalized = text.trim();
  if (!normalized) {
    figma.notify("추출된 텍스트가 없습니다.");
    return;
  }

  const base = figma.currentPage.selection[0] || figma.currentPage;
  const textNode = figma.createText();

  try {
    const font: FontName = { family: "Inter", style: "Regular" };
    await figma.loadFontAsync(font);
    textNode.fontName = font;
  } catch (error) {
    console.warn("Textify: failed to load font", error);
    figma.notify("기본 폰트를 불러오지 못했습니다.");
    textNode.remove();
    return;
  }

  textNode.characters = normalized;

  if ("x" in base && "y" in base && "height" in base) {
    const constrainedBase = base as { x: number; y: number; height: number };
    textNode.x = constrainedBase.x;
    const heightValue = typeof constrainedBase.height === "number" ? constrainedBase.height : 0;
    textNode.y = constrainedBase.y + heightValue + 16;
  } else {
    textNode.x = figma.viewport.center.x;
    textNode.y = figma.viewport.center.y;
  }

  figma.currentPage.appendChild(textNode);
  figma.notify("텍스트가 캔버스에 삽입되었습니다.");
}

function createFingerprint(bytes: Uint8Array): string {
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `${bytes.length}:${hash.toString(16)}`;
}

figma.ui.onmessage = async (rawMessage: UiToPluginMessage | undefined) => {
  if (!rawMessage) {
    return;
  }

  switch (rawMessage.type) {
    case "CONFIRM_SELECTION": {
      try {
        const selection = figma.currentPage.selection;
        if (!selection || selection.length === 0) {
          postToUi({ type: "SELECTION_STATUS", selectionCount: 0, imageCount: 0 });
          postToUi({ type: "NO_IMAGE", reason: "NO_SELECTION" });
          return;
        }

        const images = await collectImageBytes(selection);
        postToUi({
          type: "SELECTION_STATUS",
          selectionCount: selection.length,
          imageCount: images.length
        });
        if (images.length === 0) {
          postToUi({ type: "NO_IMAGE", reason: "NO_EXTRACTABLE_IMAGE" });
          return;
        }

        postToUi({ type: "START_OCR", images });
      } catch (error) {
        console.error("Textify: failed to collect images", error);
        postToUi({
          type: "INIT_ERROR",
          message: error instanceof Error ? error.message : "초기화 실패"
        });
        postToUi({ type: "SELECTION_STATUS", selectionCount: 0, imageCount: 0 });
      }
      break;
    }

    case "INSERT_TEXT": {
      await handleInsertText(rawMessage.text);
      break;
    }

    case "REQUEST_SELECTION_STATUS":
      await reportSelectionStatus();
      break;

    case "CLOSE":
      figma.closePlugin();
      break;

    default:
      console.warn("Textify: unknown message", rawMessage);
  }
};
