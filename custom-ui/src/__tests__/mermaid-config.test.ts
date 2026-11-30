import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { MermaidConfig } from 'mermaid';
import { baseMermaidConfig, getThemedMermaidConfig } from '../mermaid-config';

// These tests run the real mermaid library so they catch changes in how it
// resolves `layout`, `look` and `theme`.
vi.unmock('mermaid');
const { default: mermaid } = await import('mermaid');

type Resolved = Pick<MermaidConfig, 'layout' | 'look' | 'theme'>;

const LAYOUTS = ['dagre', 'elk', 'cose-bilkent'];
let resolved: Resolved | undefined;

class LayoutReached extends Error {}

beforeAll(() => {
  // jsdom does not implement SVG text measurement.
  Object.assign(SVGElement.prototype, {
    getBBox: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    getComputedTextLength: () => 10,
  });

  // Replace the layout algorithms with stubs that record the configuration
  // mermaid resolved for the diagram, then stop the render.
  mermaid.registerLayoutLoaders(
    LAYOUTS.map((name) => ({
      name,
      loader: () =>
        Promise.resolve({
          render: (data: { config: MermaidConfig }) => {
            const { layout, look, theme } = data.config;
            resolved = { layout, look, theme };
            throw new LayoutReached();
          },
        }),
    })),
  );
});

afterEach(() => {
  resolved = undefined;
});

async function resolveFor(code: string, config: MermaidConfig) {
  mermaid.initialize(config);
  await expect(mermaid.render('diagram', code)).rejects.toBeInstanceOf(
    LayoutReached,
  );
  return resolved;
}

describe('mermaid config', () => {
  it.each([
    ['flowchart', 'flowchart TD\n  A --> B'],
    ['graph', 'graph TD\n  A --> B'],
    ['state', 'stateDiagram-v2\n  [*] --> A'],
    ['class', 'classDiagram\n  A <|-- B'],
    ['er', 'erDiagram\n  A ||--o{ B : has'],
    ['requirement', 'requirementDiagram\n  requirement r {\n    id: 1\n  }'],
  ])(
    'keeps the Mermaid 11 dagre layout and classic look for %s',
    async (_, code) => {
      expect(await resolveFor(code, getThemedMermaidConfig('light'))).toEqual({
        layout: 'dagre',
        look: 'classic',
        theme: 'default',
      });
    },
  );

  it('would use the Mermaid 12 defaults without the pinned config', async () => {
    expect(
      await resolveFor('flowchart TD\n  A --> B', { startOnLoad: false }),
    ).toEqual({ layout: 'elk', look: 'neo', theme: 'redux-color' });
  });

  it('uses the dark theme in dark mode', async () => {
    expect(
      await resolveFor(
        'flowchart TD\n  A --> B',
        getThemedMermaidConfig('dark'),
      ),
    ).toEqual({ layout: 'dagre', look: 'classic', theme: 'dark' });
  });

  it('lets front matter choose the layout and look', async () => {
    const code = [
      '---',
      'config:',
      '  layout: elk',
      '  look: neo',
      '---',
      'flowchart TD',
      '  A --> B',
    ].join('\n');

    expect(await resolveFor(code, getThemedMermaidConfig('light'))).toEqual({
      layout: 'elk',
      look: 'neo',
      theme: 'default',
    });
  });

  it('leaves mindmap on its own layout', async () => {
    const resolvedConfig = await resolveFor(
      'mindmap\n  root\n    child',
      baseMermaidConfig,
    );
    expect(resolvedConfig?.layout).toBe('cose-bilkent');
  });

  it('renders packet diagrams with bitOrder from front matter', async () => {
    const code = (bitOrder: string) =>
      [
        '---',
        'config:',
        '  packet:',
        `    bitOrder: ${bitOrder}`,
        '---',
        'packet',
        '  0-7: "low"',
        '  8-31: "high"',
      ].join('\n');
    const firstBit = async (bitOrder: string) => {
      mermaid.initialize(getThemedMermaidConfig('light'));
      const { svg } = await mermaid.render('packet', code(bitOrder));
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      // The label of the bit drawn furthest left.
      const labels = [...doc.querySelectorAll('.packetByte')].sort(
        (a, b) => Number(a.getAttribute('x')) - Number(b.getAttribute('x')),
      );
      return labels[0]?.textContent;
    };

    expect(await firstBit('ascending')).toBe('0');
    expect(await firstBit('descending')).toBe('31');
  });
});
