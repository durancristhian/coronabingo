export interface Flags {
  useRoomExperiments: boolean
}

export interface FlagsContextData {
  flags: Flags
  toggle: (name: keyof Flags) => void
}
