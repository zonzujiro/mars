import type { BleClient } from '@capacitor-community/bluetooth-le'
import { sensorConfig, Detector } from '../../../packages/game-domain/sensor.ts'
import type { FieldState, Zone } from '../../../packages/game-domain/field.ts'
type Transport = Pick<
  typeof BleClient,
  | 'connect'
  | 'disconnect'
  | 'initialize'
  | 'getDevices'
  | 'requestDevice'
  | 'read'
  | 'startNotifications'
  | 'write'
  | 'stopNotifications'
>
const uuid = (i: number) => '4d415253-000' + i + '-4000-8000-00805f9b34fb'
const service = uuid(1),
  status = uuid(2),
  config = uuid(3)
const memory = 'mars-wearable-v1'
export class Wearable {
  client: Transport
  detector = new Detector()
  id = ''
  active = false
  generation = 0
  attempts = 0
  retry?: ReturnType<typeof setTimeout>
  settings: () => FieldState
  publish: (message: string, connected: boolean) => void
  place: (z: Zone, fresh?: boolean) => void
  storage: Storage
  constructor(
    client: Transport,
    settings: () => FieldState,
    publish: Wearable['publish'],
    place: Wearable['place'],
    storage: Storage
  ) {
    this.client = client
    this.settings = settings
    this.publish = publish
    this.place = place
    this.storage = storage
  }
  remembered() {
    try {
      return this.storage.getItem(memory)
    } catch {
      return null
    }
  }
  async connect(auto = false) {
    const known = auto ? this.remembered() : null
    if (auto && !known) return
    const token = ++this.generation
    clearTimeout(this.retry)
    this.publish('Пошук датчика…', false)
    let id = ''
    const current = () => token === this.generation
    const lost = () => {
      if (!current()) return
      this.generation++
      this.active = false
      this.id = ''
      this.place(this.detector.loseSignal())
      this.publish('Немає зв’язку · повторне підключення', false)
      this.retry = setTimeout(() => void this.connect(true), this.attempts++ < 5 ? 2000 : 6000)
    }
    try {
      await this.client.initialize()
      if (!current()) return
      const device = known
        ? (await this.client.getDevices([known])).find((d) => d.deviceId === known)
        : await this.client.requestDevice({ namePrefix: 'MARS-', optionalServices: [service] })
      if (!current()) return
      if (!device) throw Error()
      id = this.id = device.deviceId
      await this.client.connect(id, lost)
      if (!current()) {
        await this.client.disconnect(id)
        return
      }
      const receive = (v: DataView) => {
        if (!current()) return
        const now = Date.now()
        const zone = this.detector.receive(new TextDecoder().decode(v), now, this.settings())
        this.place(zone, this.detector.fresh)
      }
      await this.client.startNotifications(id, service, status, receive)
      if (!current()) return
      receive(await this.client.read(id, service, status))
      if (!current()) return
      try {
        this.storage.setItem(memory, id)
      } catch {}
      this.active = true
      this.attempts = 0
      this.publish('Підключено', true)
      await this.sync()
    } catch {
      if (!current()) return
      if (known) lost()
      else {
        this.generation++
        this.id = ''
        this.publish('Не підключено · перевірте Bluetooth і дозволи', false)
      }
      if (id) await this.client.disconnect(id).catch(() => {})
    }
  }
  private writing: Promise<void> | undefined
  private pending = false
  async sync() {
    if (!this.active) return
    this.pending = true
    if (!this.writing) {
      this.writing = this.flush().finally(() => {
        this.writing = undefined
      })
    }
    return this.writing
  }
  private async flush() {
    while (this.pending && this.active) {
      this.pending = false
      await this.writeConfig()
    }
  }
  private async writeConfig() {
    if (!this.active) return
    const token = this.generation
    try {
      for (const command of sensorConfig(this.settings(), new Date())) {
        if (token !== this.generation) return
        await this.client.write(
          this.id,
          service,
          config,
          new DataView(new TextEncoder().encode(command).buffer)
        )
      }
      if (token === this.generation) this.publish('Підключено · налаштування передано', true)
    } catch {
      if (token === this.generation) this.publish('Підключено · не вдалося записати налаштування', true)
    }
  }
  async close(forget = true) {
    clearTimeout(this.retry)
    this.generation++
    const id = this.id
    this.id = ''
    this.active = false
    this.detector.loseSignal()
    if (forget) {
      try {
        this.storage.removeItem(memory)
      } catch {}
      this.publish('Не підключено', false)
      this.place('clear')
    }
    if (id) {
      await this.client.stopNotifications(id, service, status).catch(() => {})
      await this.client.disconnect(id).catch(() => {})
    }
  }
}
