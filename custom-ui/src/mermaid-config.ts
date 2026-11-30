import type { MermaidConfig } from 'mermaid';

export type ColorMode = 'light' | 'dark';

// Mermaid 12 bundles ELK and made it the default layout, and made `neo` the
// default look for several diagram types. Pin the Mermaid 11 defaults so
// existing pages keep rendering as before; a diagram can still opt in with
// `layout` or `look` in its front matter.
//
// The layout is pinned per diagram type rather than globally: a global
// `layout` would also override diagrams that pick their own layout, such as
// mindmap (cose-bilkent) and swimlane.
const dagreLayout = { layout: 'dagre' } as const;

export const baseMermaidConfig: MermaidConfig = {
  startOnLoad: false,
  securityLevel: 'antiscript',
  look: 'classic',
  flowchart: dagreLayout,
  class: dagreLayout,
  state: dagreLayout,
  er: dagreLayout,
  requirement: dagreLayout,
};

export function getThemedMermaidConfig(colorMode: ColorMode): MermaidConfig {
  const darkMode = colorMode === 'dark';
  return {
    ...baseMermaidConfig,
    theme: darkMode ? 'dark' : 'default',
    darkMode,
    themeVariables: { darkMode },
  };
}
