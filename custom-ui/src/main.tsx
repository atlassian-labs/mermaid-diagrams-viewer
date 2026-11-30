import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './app.tsx';
import { DiagramConfig } from './config.tsx';
import { view } from '@forge/bridge';
import { useThemeObserver } from '@atlaskit/tokens';
import mermaid from 'mermaid';
import {
  baseMermaidConfig,
  ColorMode,
  getThemedMermaidConfig,
} from './mermaid-config.ts';
import '@atlaskit/css-reset';

// Enable Atlaskit theme once at startup.
// mermaid.initialize() with base config runs here so detectType() in
// code-blocks/index.ts works before any React component mounts.
void view.theme.enable();
mermaid.initialize(baseMermaidConfig);

type AppMode = 'viewer' | 'config' | 'loading';

function initMermaidTheme(colorMode: ColorMode) {
  mermaid.initialize(getThemedMermaidConfig(colorMode));
}

function Root() {
  const [mode, setMode] = useState<AppMode>('loading');
  const { colorMode } = useThemeObserver();
  useEffect(() => {
    view
      .getContext()
      .then((context) => {
        // Forge sets extension.macro.isConfiguring = true when the macro
        // config dialog is open (both on insert and on edit of existing macro).
        const ext = context.extension as {
          macro?: { isConfiguring?: boolean };
        };
        const isConfig = ext.macro?.isConfiguring === true;
        setMode(isConfig ? 'config' : 'viewer');
      })
      .catch(() => {
        setMode('viewer');
      });
  }, []);

  // Re-initialize mermaid theme whenever colorMode changes so the next
  // diagram render always picks up the correct theme without a blink.
  useEffect(() => {
    if (!colorMode) {
      return;
    }
    initMermaidTheme(colorMode);
  }, [colorMode]);

  if (mode === 'loading') {
    return null;
  }

  if (!colorMode) {
    return null;
  }

  if (mode === 'config') {
    return <DiagramConfig />;
  }

  return <App colorMode={colorMode} />;
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element not found');
}

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
