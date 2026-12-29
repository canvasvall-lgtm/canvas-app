/** Todas las pestañas de cada perfil. Al añadir una a la app, añádela también aquí */
export const TABS = [
  {
    id: 'direccion',
    key: 'canvas_tab_ceo',
    tabs: [
      ...['dashboard', 'groups', 'daily', 'students', 'stats', 'audit'],
      ...['payments', 'expenses', 'historico', 'export', 'teacherpay'],
      ...['workshops', 'cumpleanos', 'reto', 'vouchers', 'tienda', 'limpieza', 'llaves'],
      ...['settings', 'condiciones'],
    ],
  },
  {
    id: 'profesora',
    key: 'canvas_tab_teacher',
    tabs: ['mine', 'all', 'hours', 'talleres', 'reto', 'materiales', 'limpieza', 'llaves'],
  },
  {
    id: 'alumno-1',
    key: 'canvas_tab',
    tabs: ['clase', 'pagos', 'recuperar', 'avisos', 'misdatos', 'talleres', 'tienda', 'reto'],
  },
  { id: 'alumno-6', key: 'canvas_tab', tabs: ['clase', 'pagos', 'recuperar'] },
  { id: 'alumno-7', key: 'canvas_tab', tabs: ['recuperar'] },
];
