// test/victron-virtual-heatpump.test.js
/* eslint-env jest */
const heatpump = require('../src/nodes/victron-virtual/device-type/heatpump')

function makeFixtures () {
  return {
    ifaceDesc: { properties: {} },
    iface: {},
    node: { error: jest.fn() }
  }
}

describe('heatpump device module', () => {
  test('exports required contract', () => {
    expect(typeof heatpump.properties).toBe('function')
    expect(typeof heatpump.getServiceType).toBe('function')
    expect(typeof heatpump.initialize).toBe('function')
    expect(typeof heatpump.onPropertiesChanged).toBe('function')
    expect(heatpump.supportsS2).toBe(true)
  })

  describe('normal mode', () => {
    test('getServiceType returns heatpump', () => {
      expect(heatpump.getServiceType({})).toBe('heatpump')
      expect(heatpump.getServiceType({ heatpump_grid_meter_only: false })).toBe('heatpump')
    })

    test('properties include Position', () => {
      expect(heatpump.properties({}).Position).toBeDefined()
    })

    test('initialize sets Position/PhaseSetting for single phase', () => {
      const { ifaceDesc, iface, node } = makeFixtures()
      const result = heatpump.initialize({ heatpump_nrofphases: 1, heatpump_phasesetting: 2 }, ifaceDesc, iface, node)
      expect(iface.Position).toBe(0)
      expect(iface.PhaseSetting).toBe(2)
      expect(ifaceDesc.properties['Ac/L2/Power']).toBeDefined()
      expect(result).toBe('Virtual 1-phase heat pump')
    })

    test('initialize adds L1-L3 for 3-phase', () => {
      const { ifaceDesc, iface, node } = makeFixtures()
      heatpump.initialize({ heatpump_nrofphases: 3 }, ifaceDesc, iface, node)
      expect(ifaceDesc.properties['Ac/L1/Power']).toBeDefined()
      expect(ifaceDesc.properties['Ac/L2/Power']).toBeDefined()
      expect(ifaceDesc.properties['Ac/L3/Power']).toBeDefined()
    })

    test('S2 support enabled exposes transport properties only, no RmSettings', () => {
      const { ifaceDesc, iface, node } = makeFixtures()
      heatpump.initialize({ heatpump_nrofphases: 1, enable_s2support: true }, ifaceDesc, iface, node)
      expect(ifaceDesc.__enableS2).toBe(true)
      expect(ifaceDesc.properties['S2/0/Active']).toBeDefined()
      expect(Object.keys(ifaceDesc.properties).some(k => k.startsWith('S2/0/RmSettings/'))).toBe(false)
    })

    test('onPropertiesChanged accumulates energy when heatpump_auto_energy is true', () => {
      const instance = { 'Ac/L1/Power': 500 }
      const changes = { 'Ac/L1/Power': 600 }
      const result = heatpump.onPropertiesChanged({
        changes,
        instance,
        config: { heatpump_auto_energy: true, heatpump_nrofphases: 1 }
      })
      expect(result).toBe(changes)
    })

    test('onPropertiesChanged is a no-op when heatpump_auto_energy is false', () => {
      const instance = { 'Ac/L1/Power': 500 }
      const changes = { 'Ac/L1/Power': 600 }
      const result = heatpump.onPropertiesChanged({
        changes,
        instance,
        config: { heatpump_auto_energy: false, heatpump_nrofphases: 1 }
      })
      expect(result['Ac/Energy/Forward']).toBeUndefined()
    })
  })

  describe('grid meter only mode', () => {
    test('getServiceType returns grid', () => {
      expect(heatpump.getServiceType({ heatpump_grid_meter_only: true })).toBe('grid')
    })

    test('properties omit Position', () => {
      expect(heatpump.properties({ heatpump_grid_meter_only: true }).Position).toBeUndefined()
    })

    test('initialize does not add Position/PhaseSetting or S2 support', () => {
      const { ifaceDesc, iface, node } = makeFixtures()
      const result = heatpump.initialize({ heatpump_nrofphases: 1, heatpump_grid_meter_only: true, enable_s2support: true }, ifaceDesc, iface, node)
      expect(iface.Position).toBeUndefined()
      expect(iface.PhaseSetting).toBeUndefined()
      expect(ifaceDesc.__enableS2).toBeUndefined()
      expect(result).toBe('Virtual 1-phase heat pump (grid meter mode)')
    })

    test('onPropertiesChanged is a no-op even when heatpump_auto_energy is true', () => {
      const instance = { 'Ac/L1/Power': 500 }
      const changes = { 'Ac/L1/Power': 600 }
      const result = heatpump.onPropertiesChanged({
        changes,
        instance,
        config: { heatpump_auto_energy: true, heatpump_grid_meter_only: true, heatpump_nrofphases: 1 }
      })
      expect(result['Ac/Energy/Forward']).toBeUndefined()
    })
  })
})
