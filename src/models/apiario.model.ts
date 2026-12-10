import { ModeloBase } from "./modeloBase";
import { EstadoModelo } from "./index";
import { Ubicacion, type UbicacionMapa } from "./ubicacion.model";

export interface Apiario {
  id?: string;
  userId: string;
  nombre: string;
  ubicacion: UbicacionMapa;
  notas: string;
  estado: EstadoModelo;
  createdAtLocal?: string;
  createdAt?: string | any;
}

export class ApiarioModel extends ModeloBase {
  public nombre: string;
  public ubicacion?: Ubicacion;
  public notas: string;
  public estado: EstadoModelo;

  constructor(data: Apiario) {
    super();
    if (data.id) this.id = data.id;
    this.userId = data.userId;
    this.nombre = data.nombre;
    this.ubicacion = Ubicacion.from(data.ubicacion);
    this.notas = data.notas;
    this.estado = data.estado;
    this.createdAtLocal = data.createdAtLocal;
    this.createdAt = data.createdAt;
  }

  public ubicacionTexto(): string {
    if (!this.ubicacion) return "Sin ubicación";
    return this.ubicacion.format();
  }

  public esActivo(): boolean {
    return this.estado === EstadoModelo.ACTIVO;
  }
}
