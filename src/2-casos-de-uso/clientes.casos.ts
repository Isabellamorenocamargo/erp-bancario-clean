// Casos de uso del dominio 3 - CLIENTES (CRM). UC-001 Registrar y administrar clientes
import { Cliente, DatosNuevoCliente, TipoDocumento, crearCliente, documentosFaltantes, evaluarKYC } from '../1-dominio/clientes';
import { ErrorDeNegocio, generarId } from '../1-dominio/comun';
import { CasoDeUsoBase } from './base';

export class ClientesCasosDeUso extends CasoDeUsoBase {
  listar(): Cliente[] {
    return this.ctx.repos.clientes.listar();
  }

  registrar(datos: DatosNuevoCliente): Cliente {
    return this.ejecutar('clientes.registrar', `UC-001 Registrar cliente ${datos.nombre}`, () => {
      if (this.ctx.repos.clientes.listar().some((c) => c.documento === datos.documento))
        throw new ErrorDeNegocio('Ya existe un cliente con ese documento');
      const cliente = crearCliente(datos, this.ahora());
      this.ctx.repos.clientes.guardar(cliente);
      this.ctx.bus.publicar('clientes.registrado', { clienteId: cliente.id, tipo: cliente.tipo, ciudad: cliente.ciudad });
      return cliente;
    });
  }

  agregarDocumento(clienteId: string, tipo: TipoDocumento, nombreArchivo: string): Cliente {
    return this.ejecutar('clientes.expediente', `Expediente digital: ${tipo} (${nombreArchivo})`, () => {
      const c = this.obtener(this.ctx.repos.clientes, clienteId, 'Cliente');
      if (!nombreArchivo.trim()) throw new ErrorDeNegocio('Debe indicar el archivo');
      const actualizado = { ...c, expediente: [...c.expediente, { id: generarId('DOC'), tipo, nombreArchivo, fecha: this.ahora() }] };
      this.ctx.repos.clientes.guardar(actualizado);
      this.ctx.bus.publicar('clientes.documento', { clienteId, tipo });
      return actualizado;
    });
  }

  /** KYC / vinculación: valida expediente y consulta listas restrictivas (gateway externo). */
  evaluarKYC(clienteId: string): Cliente {
    return this.ejecutar('clientes.kyc', 'Evaluar KYC / vinculación', () => {
      const c = this.obtener(this.ctx.repos.clientes, clienteId, 'Cliente');
      const r = evaluarKYC(c, this.ctx.listaRestrictiva.estaReportado(c.documento));
      const actualizado = { ...c, estadoKYC: r.estado, motivoKYC: r.motivo };
      this.ctx.repos.clientes.guardar(actualizado);
      this.ctx.bus.publicar('clientes.kyc', { clienteId, estado: r.estado });
      if (r.estado === 'APROBADO') this.ctx.notificador.enviar(c.id, 'Su vinculación al banco fue aprobada. ¡Bienvenido!');
      return actualizado;
    });
  }

  faltantes(clienteId: string) {
    const c = this.ctx.repos.clientes.obtener(clienteId);
    return c ? documentosFaltantes(c) : [];
  }
}
