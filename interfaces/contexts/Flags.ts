export interface Flags {
  extraSounds: boolean
  useRoomExperiments: boolean
}

export interface FlagsDispatch {
  toggle: (name: keyof Flags) => void
}
