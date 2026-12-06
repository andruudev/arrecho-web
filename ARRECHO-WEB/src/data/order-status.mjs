export const orderTransitions = {
  nuevo: ['confirmado', 'cancelado'],
  confirmado: ['preparado', 'cancelado'],
  preparado: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};
