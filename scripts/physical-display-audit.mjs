import assert from 'node:assert/strict'

// Executed in the ship frame. The old .ex-panel nodes are intentionally hidden
// accessibility mirrors, not the native panels projected onto the live glass.
export function readPhysicalDisplays(nodes) {
  return nodes.map(node => {
    const box = node.getBoundingClientRect()
    const style = getComputedStyle(node)
    const deck = node.closest('.hx9-spatial-deck')
    return {
      screen: node.dataset.screen,
      label: node.getAttribute('aria-label'),
      text: node.innerText,
      visible: !node.hidden && !deck?.hidden && !deck?.inert &&
        box.width > 0 && box.height > 0 && style.display !== 'none' &&
        style.visibility === 'visible' && Number(style.opacity) > 0,
      transform: node.style.transform,
      quad: node.__orbitaGlassQuad ?? null,
      profileFacts: node.querySelector('.ed-profile-facts')?.innerText ?? '',
      selectedProject: node.querySelector('.sd-select')?.value ?? null,
      readme: node.querySelector('.ed-continuous-readme')?.innerText ?? '',
    }
  })
}

export function assertPhysicalDisplays(displays, context) {
  assert.deepEqual(displays.map(d => d.screen), ['2', '0', '3'], `${context}: three physical glass panels`)
  for (const display of displays) {
    assert.equal(display.visible, true, `${context}: screen ${display.screen} is visible and interactive`)
    assert.match(display.transform, /^matrix3d\(/, `${context}: live glass transform`)
    assert.equal(display.quad?.length, 4, `${context}: four live projected corners`)
    assert.ok(display.quad.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), `${context}: finite glass corners`)
    assert.ok(display.text.trim().length > 40, `${context}: real panel content`)
  }
  assert.match(displays[0].text.toLocaleUpperCase(), /LÊ QUỐC KHÁNH/, `${context}: creator identity`)
  assert.match(displays[0].profileFacts, /GPA/, `${context}: consolidated education facts`)
  assert.equal(displays[1].selectedProject, 'heroes-assemble', `${context}: selected real project`)
  assert.match(displays[1].text.toLocaleLowerCase(), /heroes assemble/, `${context}: project title`)
  assert.ok(displays[2].readme.trim().length > 100, `${context}: original project README loaded`)
}

export async function auditPhysicalDisplays(frame, context, timeout, {portrait = false, onScreen = async () => {}} = {}) {
  const panels = frame.locator('.hx9-spatial-panel')
  if (portrait) {
    // Narrow cameras intentionally cull off-screen side glass. Use the actual
    // visitor controls and verify every display when it has been brought close.
    await frame.locator('.sd-touch-dock [data-td="0"]').click({timeout})
    await frame.locator('.hx9-spatial-panel[data-screen="0"]').waitFor({state: 'visible', timeout})
  } else {
    for (const screen of ['2', '0', '3']) {
      await frame.locator(`.hx9-spatial-panel[data-screen="${screen}"]`).waitFor({state: 'visible', timeout})
    }
  }
  await frame.locator('.sd-select').selectOption('heroes-assemble', {timeout})
  if (!portrait) {
    await frame.locator('.ed-continuous-readme').waitFor({state: 'visible', timeout})
    const displays = await panels.evaluateAll(readPhysicalDisplays)
    assertPhysicalDisplays(displays, context)
    return displays
  }
  const displays = []
  for (const screen of ['2', '0', '3']) {
    await frame.locator(`.sd-touch-dock [data-td="${screen}"]`).click({timeout})
    const panel = frame.locator(`.hx9-spatial-panel[data-screen="${screen}"][data-focused="true"]`)
    await panel.waitFor({state: 'visible', timeout})
    if (screen === '3') await panel.locator('.ed-continuous-readme').waitFor({state: 'visible', timeout})
    displays.push(...await panel.evaluateAll(readPhysicalDisplays))
    await onScreen(screen)
  }
  assertPhysicalDisplays(displays, context)
  return displays
}
