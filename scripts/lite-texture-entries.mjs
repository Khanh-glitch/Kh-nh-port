// Build in dependency order: the generated URLs include transitive content
// hashes, so a cached importer cannot keep pointing to an old dependency.
export const liteTextureEntries = [
 ['data.ts','lite-data.js'],
 ['lib/audio.ts','lite-audio.js'],
 ['lib/heroRenderer.ts','lite-hero.js'],
 ['lib/heroSurface.ts','lite-hero-surface.js'],
 ['lib/textureViewport.ts','lite-viewport.js'],
 ['lib/gameRenderer.ts','lite-game.js'],
 ['lib/eventMapRenderer.ts','lite-event-map.js'],
 ['lib/spectrumRenderer.ts','lite-spectrum.js'],
 ['lib/portfolioSurface.ts','lite-portfolio.js'],
]
