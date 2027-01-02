import { ReactNode } from 'react'
import Crash from '~/components/Crash'
import NotFound from '~/pages/404'
import About from '~/pages/about'
import PrintableKit from '~/pages/cartones-de-bingo-para-imprimir'
import Home from '~/pages/index'
import RoomPage from '~/pages/room/[roomId]'
import PlayerPage from '~/pages/room/[roomId]/[playerId]'
import SetupPage from '~/pages/room/[roomId]/admin'
import { printableKitPath } from '~/utils/localizedPaths'
import {
  CALLED_FOR_BINGO,
  CALLED_FOR_LINE,
  fullRoom,
  HOST_ID,
  LONG_NAME,
  PLAYER_ID,
  playersData,
  won,
} from './fixtures'
import ShareImage from './ShareImage'
import World, { WorldProps } from './World'

interface Scene extends Omit<WorldProps, 'children'> {
  /** Components that are only seen here. */
  components?: string[]
  file: string
  id: string
  page: ReactNode
  title: string
}

const ROOM = '/room/[roomId]'
const SETUP = '/room/[roomId]/admin'
const PLAYER = '/room/[roomId]/[playerId]'

export const mainScenes: Scene[] = [
  {
    components: ['CreateRoom', 'Layout', 'Container'],
    file: 'pages/index.tsx',
    id: 'inicio',
    page: <Home />,
    pathname: '/',
    title: 'Inicio',
  },
  {
    components: ['Players'],
    file: 'pages/room/[roomId]/admin.tsx',
    id: 'preparar',
    page: <SetupPage />,
    pathname: SETUP,
    room: { readyToPlay: false },
    title: 'Preparar sala',
  },
  {
    file: 'pages/room/[roomId].tsx',
    id: 'sala',
    page: <RoomPage />,
    pathname: ROOM,
    title: 'Sala: elegir quién eres',
  },
  {
    components: ['GameTable', 'Options', 'NewGame', 'Tickets'],
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'dirigir',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: HOST_ID,
    title: 'Partida, para quien dirige',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'jugar',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: PLAYER_ID,
    title: 'Partida, para quien juega',
  },
]

export const otherScenes: Scene[] = [
  {
    file: 'pages/room/[roomId]/admin.tsx',
    id: 'preparar-vacia',
    page: <SetupPage />,
    pathname: SETUP,
    players: [],
    room: { adminId: '', readyToPlay: false },
    title: 'Preparar sala, sin personas',
  },
  {
    adding: [{ ...playersData[0], id: 'guardando', name: 'Vecina del 4º B' }],
    file: 'pages/room/[roomId]/admin.tsx',
    flags: { useRoomExperiments: true },
    id: 'preparar-guardando',
    notAdded: ['Tío Cacho'],
    page: <SetupPage />,
    pathname: SETUP,
    room: { activateAdminCode: true, readyToPlay: false },
    title: 'Preparar sala, guardando, con un error y con código',
  },
  {
    file: 'pages/room/[roomId]/admin.tsx',
    id: 'preparar-llena',
    page: <SetupPage />,
    pathname: SETUP,
    players: fullRoom,
    room: { readyToPlay: false },
    title: 'Preparar sala, con todas las personas que entran',
  },
  {
    components: ['GameInProgress', 'Restart'],
    file: 'pages/room/[roomId]/admin.tsx',
    id: 'preparar-en-partida',
    page: <SetupPage />,
    pathname: SETUP,
    title: 'Preparar sala, con una partida en curso',
  },
  {
    file: 'pages/room/[roomId].tsx',
    id: 'sala-esperando',
    page: <RoomPage />,
    pathname: ROOM,
    room: { readyToPlay: false },
    title: 'Sala, antes de abrirla',
  },
  {
    components: ['PhysicalDrawBoard'],
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'bolillero-fisico',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: HOST_ID,
    room: { bingoSpinner: false },
    title: 'Partida con bolillero físico',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'cantar',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: PLAYER_ID,
    room: { selectedNumbers: CALLED_FOR_LINE },
    title: 'Partida, con una línea lista para cantar',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'cerca-de-ganar',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: HOST_ID,
    room: { selectedNumbers: CALLED_FOR_LINE },
    title: 'Partida, para quien dirige, con líneas para anunciar',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'bingo-cantado',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: HOST_ID,
    room: {
      prizes: [won('bingo', 2, CALLED_FOR_BINGO)],
      selectedNumbers: CALLED_FOR_BINGO,
    },
    title: 'Partida, para quien dirige, con bingo cantado',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'partida-sin-numeros',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: HOST_ID,
    room: { selectedNumbers: [] },
    title: 'Partida sin números todavía',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'partida-nombre-largo',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: 'persona-6',
    room: {
      hideNumbersMeaning: true,
      name: `Cumpleaños de ${LONG_NAME}`,
    },
    title: 'Partida con nombres largos y sin significados',
  },
  {
    components: ['ConnectionNotice'],
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'sin-conexion',
    outdated: true,
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: PLAYER_ID,
    title: 'Partida sin conexión (avisa a los 5 segundos)',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'codigo',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: HOST_ID,
    room: { activateAdminCode: true },
    title: 'Código de la sala (caracol, arcoíris, banana)',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'jugar-esperando',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: PLAYER_ID,
    room: { readyToPlay: false },
    title: 'Cartones, antes de abrir la sala',
  },
  {
    file: 'pages/room/[roomId]/[playerId].tsx',
    id: 'persona-inexistente',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: 'nadie',
    title: 'Persona que no está en la sala',
  },
  {
    file: 'utils/renderUnavailableRoom.tsx',
    id: 'cargando',
    page: <RoomPage />,
    pathname: ROOM,
    remote: 'loading',
    title: 'Sala cargando',
  },
  {
    file: 'utils/renderUnavailableRoom.tsx',
    id: 'error',
    page: <RoomPage />,
    pathname: ROOM,
    remote: 'failure',
    title: 'Sala que no carga',
  },
  {
    file: 'utils/renderUnavailableRoom.tsx',
    id: 'sala-inexistente',
    page: <RoomPage />,
    pathname: ROOM,
    remote: 'missing',
    title: 'Sala que no existe',
  },
  {
    file: 'utils/renderUnavailableRoom.tsx',
    id: 'sala-anterior',
    page: <RoomPage />,
    pathname: ROOM,
    room: { code: '' },
    title: 'Sala de una versión anterior',
  },
  {
    file: 'pages/room/[roomId].tsx',
    id: 'sala-bloqueada',
    page: <RoomPage />,
    pathname: ROOM,
    room: { locked: true },
    title: 'Sala bloqueada',
  },
  {
    file: 'components/Tickets.tsx',
    id: 'cartones-sin-cargar',
    page: <PlayerPage />,
    pathname: PLAYER,
    playerId: PLAYER_ID,
    room: { ticketsVersion: 99 },
    title: 'Cartones que no cargan',
  },
  {
    file: 'pages/cartones-de-bingo-para-imprimir.tsx',
    id: 'imprimir',
    page: <PrintableKit />,
    pathname: printableKitPath,
    title: 'Cartones para imprimir',
  },
  {
    components: ['TrustPage'],
    file: 'pages/about.tsx',
    id: 'acerca',
    page: <About />,
    pathname: '/about',
    title: 'Acerca de (igual que Contacto y Privacidad)',
  },
  {
    file: 'pages/404.tsx',
    id: 'no-encontrada',
    page: <NotFound />,
    pathname: '/404',
    title: 'Página que no existe',
  },
  {
    components: ['Crash'],
    file: 'pages/_app.tsx',
    id: 'cierre-en-la-sala',
    page: <Crash />,
    pathname: PLAYER,
    title: 'La app falló en una sala',
  },
  {
    file: 'pages/_error.tsx',
    id: 'cierre',
    page: <Crash />,
    pathname: '/',
    title: 'La app falló en otra página',
  },
  {
    file: 'assets/social',
    id: 'imagen-para-compartir',
    page: <ShareImage />,
    title: 'Imagen para compartir, para ver a 600 px de ancho',
  },
]

export function SceneView({ id }: { id: string }) {
  const scene = [...mainScenes, ...otherScenes].find(s => s.id === id)
  if (!scene) return <p>No hay una escena con ese nombre.</p>

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { components, file, id: key, page, title, ...world } = scene
  return (
    <World key={key} {...world}>
      {page}
    </World>
  )
}
