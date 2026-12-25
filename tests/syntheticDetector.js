export function syntheticDetector() {
  const peripheral = Object.assign(new EventTarget(), { id: 'fixture', name: 'MARS-TEST' })
  const data = (x) => new DataView(new TextEncoder().encode(x).buffer)
  const status = Object.assign(new EventTarget(), {
    startNotifications() {},
    stopNotifications() {},
    readValue: () => data(sessionStorage.getItem('fixture.initialSignal') || 'R|1|2|-57')
  })
  window.commands = []
  peripheral.gatt = {
    connect() {
      this.connected = true
      return this
    },
    disconnect() {
      this.connected = false
    },
    getPrimaryService(uuid) {
      const service = {
        device: peripheral,
        uuid,
        getCharacteristic(id) {
          if (id.includes('-0002-')) return Object.assign(status, { uuid: id, service })
          return {
            writeValueWithResponse(v) {
              window.commands.push(new TextDecoder().decode(v))
            }
          }
        }
      }
      return service
    }
  }
  Object.defineProperty(navigator, 'bluetooth', {
    value: { getAvailability: () => true, requestDevice: () => peripheral, getDevices: () => [peripheral] }
  })
  window.transmit = (value) => {
    status.value = data(value)
    status.dispatchEvent(new Event('characteristicvaluechanged'))
  }
}
