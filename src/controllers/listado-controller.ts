import type {ReactiveController, ReactiveControllerHost} from "lit";
import {ModeloBase} from "../models";

export type FiltroEstado = "todos" | "activos" | "inactivos";

/**
 * Controller reutilizable para gestionar el filtrado de items por estado
 * (todos, activos o inactivos) en componentes de listado.
 *
 * Encapsula el estado `filtro` y la lógica de filtrado y conteo,
 * eliminando código repetido entre los componentes de listado.
 * Utiliza el método `esActivo()` de `ModeloBase` para determinar
 * si un item está activo.
 */
export class ListadoController implements ReactiveController {
  private host: ReactiveControllerHost;

  public filtro: FiltroEstado = "activos";

  constructor(host: ReactiveControllerHost) {
    this.host = host;
    host.addController(this);
  }

  hostConnected(): void {
    // No se requiere acción al conectar el host.
  }

  /**
   * Filtra los items según el estado de `filtro`.
   * Usa el método `esActivo()` de cada modelo para determinar visibilidad.
   */
  getFilteredItems(items: ModeloBase[]): ModeloBase[] {
    if (this.filtro === "todos") return items;
    if (this.filtro === "activos") return items.filter((item) => item.esActivo());
    return items.filter((item) => !item.esActivo());
  }

  /**
   * Calcula las cantidades totales, activas e inactivas para los chips de filtro.
   */
  getCounts(items: ModeloBase[]): { total: number; activos: number; inactivos: number } {
    const activos = items.filter((item) => item.esActivo()).length;
    return {
      total: items.length,
      activos,
      inactivos: items.length - activos,
    };
  }

  /**
   * Cambia el filtro de estado activo y actualiza la vista.
   */
  setFiltro(filtro: FiltroEstado): void {
    this.filtro = filtro;
    this.host.requestUpdate();
  }
}
