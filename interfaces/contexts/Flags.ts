export interface Flags {
  extraSounds: boolean
  useRoomExperiments: boolean
}

export interface FlagsContextData {
  flags: Flags
  toggle: (name: keyof Flags) => void
}
