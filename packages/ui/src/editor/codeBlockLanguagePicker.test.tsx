// @vitest-environment happy-dom

import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { act, type ReactNode } from "react";
// @ts-expect-error This package does not ship @types/react-dom; the test only
// needs createRoot's render/unmount surface.
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MarkyCodeBlock } from "./CodeBlockExtension";

type Root = {
	render(children: ReactNode): void;
	unmount(): void;
};

const roots: Root[] = [];

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
	act(() => {
		for (const root of roots) root.unmount();
	});
	roots.length = 0;
	document.body.replaceChildren();
});

function CodeBlockEditor({ content }: { content: JSONContent }) {
	const editor = useEditor({
		extensions: [StarterKit.configure({ codeBlock: false }), MarkyCodeBlock],
		content,
	});
	return <EditorContent editor={editor} />;
}

describe("code block language picker", () => {
	it("shows YAML for yaml-tagged code blocks and highlights the code", async () => {
		await renderCodeBlock(codeBlockDoc("yaml", "name: marky"));

		expect(languageTrigger()?.textContent).toBe("YAML");

		const code = document.body.querySelector("code");
		expect(code?.className).toBe("language-yaml");
		expect(code?.querySelector(".hljs-attr")?.textContent).toBe("name:");
	});

	it("switches a plain code block to highlighted YAML via the picker", async () => {
		await renderCodeBlock(codeBlockDoc(null, "name: marky"));

		expect(languageTrigger()?.textContent).toBe("Plain text");

		await selectLanguage("YAML");

		expect(languageTrigger()?.textContent).toBe("YAML");
		const code = document.body.querySelector("code");
		expect(code?.className).toBe("language-yaml");
		expect(code?.querySelector(".hljs-attr")?.textContent).toBe("name:");
	});
});

function codeBlockDoc(language: string | null, text: string): JSONContent {
	return {
		type: "doc",
		content: [
			{
				type: "codeBlock",
				attrs: { language },
				content: [{ type: "text", text }],
			},
		],
	};
}

async function renderCodeBlock(content: JSONContent) {
	const container = document.createElement("div");
	document.body.append(container);
	const root = createRoot(container);
	roots.push(root);
	await act(async () => {
		root.render(<CodeBlockEditor content={content} />);
	});
}

function languageTrigger() {
	return document.body.querySelector<HTMLButtonElement>(
		".pm-code-block-language",
	);
}

async function selectLanguage(label: string) {
	const trigger = languageTrigger();
	if (!trigger) throw new Error("Expected code block language trigger");

	await act(async () => {
		trigger.dispatchEvent(
			new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
		);
		trigger.dispatchEvent(
			new MouseEvent("click", { bubbles: true, button: 0 }),
		);
		await tick();
	});

	const option = [
		...document.body.querySelectorAll<HTMLElement>("[role=option]"),
	].find((el) => el.textContent === label);
	if (!option) throw new Error(`Expected ${label} in the language picker`);

	// Hover-highlight the item first and let Base UI flush the highlight state;
	// its click handler ignores clicks on unhighlighted items.
	await act(async () => {
		option.dispatchEvent(
			new MouseEvent("mousemove", { bubbles: true, clientX: 5, clientY: 5 }),
		);
	});

	await act(async () => {
		option.dispatchEvent(
			new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
		);
		option.dispatchEvent(new MouseEvent("click", { bubbles: true, button: 0 }));
		await tick();
	});
}

function tick() {
	return new Promise((resolve) => setTimeout(resolve, 50));
}
