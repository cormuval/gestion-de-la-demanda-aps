import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }));
vi.mock("@/modules/solicitudes/actions/getRevisionCatalogos.action", () => ({
    getRevisionCatalogos: vi.fn()
}));
vi.mock("@/modules/solicitudes/actions/getSolicitudes.action", () => ({ getSolicitudes: vi.fn() }));
vi.mock("@/modules/solicitudes/actions/gestionarSolicitud.action", () => ({ gestionarSolicitud: vi.fn() }));
vi.mock("@/modules/solicitudes/actions/guardarUsuario.action", () => ({ actualizarUsuario: vi.fn() }));
vi.mock("@/modules/solicitudes/actions/getOtrasSolicitudes.action", () => ({ getOtrasSolicitudes: vi.fn() }));
vi.mock("@/modules/solicitudes/actions/editarCita.action", () => ({ editarCita: vi.fn() }));
vi.mock("@/modules/solicitudes/actions/verificarSolicitudPendiente.action", () => ({ verificarSolicitudPendiente: vi.fn() }));
vi.mock("@/modules/comunicador/actions/registrarLlamada.action", () => ({ registrarLlamada: vi.fn() }));
vi.mock("@/shared/components/ui/dropdown-menu", () => ({
    DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div role="menu">{children}</div>,
    DropdownMenuGroup: ({ children }: { children: React.ReactNode }) => <div role="group">{children}</div>,
    DropdownMenuItem: ({ children, onSelect }: { children: React.ReactNode; onSelect?: (event: Event) => void }) => (
        <button type="button" role="menuitem" onClick={(event) => onSelect?.(event.nativeEvent)}>
            {children}
        </button>
    )
}));

// actions
import { getOtrasSolicitudes } from "@/modules/solicitudes/actions/getOtrasSolicitudes.action";
import { editarCita } from "@/modules/solicitudes/actions/editarCita.action";
import { getRevisionCatalogos } from "@/modules/solicitudes/actions/getRevisionCatalogos.action";
import { getSolicitudes } from "@/modules/solicitudes/actions/getSolicitudes.action";
import { gestionarSolicitud } from "@/modules/solicitudes/actions/gestionarSolicitud.action";
import { actualizarUsuario } from "@/modules/solicitudes/actions/guardarUsuario.action";
import { verificarSolicitudPendiente } from "@/modules/solicitudes/actions/verificarSolicitudPendiente.action";
import { registrarLlamada } from "@/modules/comunicador/actions/registrarLlamada.action";
// types
import { ERROR_SOLICITUD_NO_PENDIENTE } from "@/modules/solicitudes/types/gestion";
import { ERROR_CITA_CERRADA } from "@/modules/comunicador/types/comunicador";
// components
import { RevisarSolicitudesView } from "./RevisarSolicitudesView";
// lib
import { toast } from "sonner";

const solicitudBase = {
    id_solicitud: "SOL-1",
    centro_id: "650",
    tipo_solicitud_id: 1,
    motivo_id: 1,
    fecha_inicio: new Date("2026-09-01T00:00:00"),
    rut_usuario: "12345678-5",
    descripcion: "Base",
    estado_solicitud: "En Curso",
    accion: "En espera de validación",
    priorizacion_admin: 10,
    usuario: {
        rut: "12345678-5",
        nombre: "Juan",
        apellido: "Perez",
        nombre_social: "Social Perez",
        genero: "Masculino",
        fecha_nacimiento: null,
        sector: null,
        telefono: null,
        telefono_alternativo: null,
        correo_contacto: null,
        gestante: "No aplica",
        discapacidad: "El usuario no poseé una credencial de discapacidad y no es cuidador(a) de una persona con discapacidad.",
        centro_id: "650"
    },
    tipoSolicitud: { nombre_tipo_solicitud: "Atencion" },
    motivo: { nombre_motivo: "Control" },
    orientador: { nombre: "Orientadora Uno" },
    razon_rechazo: null,
    fecha_validacion: null,
    gestor: null,
    citas: []
};

const solicitudAsociada = {
    ...solicitudBase,
    id_solicitud: "SOL-2",
    accion: "Realizar solicitud",
    usuario: {
        ...solicitudBase.usuario,
        nombre: "Paciente",
        apellido: "Asociada",
        nombre_social: "Social Asociada",
        telefono: "32 222 2222",
        telefono_alternativo: "9 8765 4321",
        correo_contacto: "asociada@example.com"
    }
};

function fechaFutura(dias: number): string {
    const fecha = new Date();
    fecha.setHours(12, 0, 0, 0);
    fecha.setDate(fecha.getDate() + dias);
    const year = fecha.getFullYear();
    const month = String(fecha.getMonth() + 1).padStart(2, "0");
    const day = String(fecha.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

const fechaCitaEditable = fechaFutura(7);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRevisionCatalogos).mockResolvedValue({
        ok: true,
        data: { tiposSolicitud: [], motivos: [], profesionales: [], prestaciones: [], centros: [] }
    } as Awaited<ReturnType<typeof getRevisionCatalogos>>);
    vi.mocked(getSolicitudes).mockResolvedValue({
        ok: true,
        data: { solicitudes: [solicitudBase], total: 1, page: 1, pageSize: 100, totalPages: 1 }
    } as unknown as Awaited<ReturnType<typeof getSolicitudes>>);
    vi.mocked(getOtrasSolicitudes).mockResolvedValue({
        ok: true,
        data: {
            solicitudes: [{
                ...solicitudAsociada,
                citas: [
                {
                    id_cita: "CITA-1",
                    solicitud_id: "SOL-2",
                    estado_cita: "Sin llamadas",
                    observacion: null,
                    priorizacion_clinica: "Alta",
                    fecha_estimada_atencion: new Date(`${fechaCitaEditable}T00:00:00`),
                    profesional: { nombre: "Medico" },
                    prestacion: { nombre_prestacion: "Consulta" },
                    gestor: null,
                    llamadas: [],
                    editable: true,
                    puedeRegistrarRechazo: true
                }
                ]
            }]
        }
    } as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
    vi.mocked(verificarSolicitudPendiente).mockResolvedValue({ ok: true, data: { pendiente: true, estado: "En Curso" } });
    vi.mocked(registrarLlamada).mockResolvedValue({
        ok: true,
        data: { estadoCita: "Cita Rechazada (No necesaria)", solicitudRealizada: false }
    } as never);
    vi.mocked(editarCita).mockResolvedValue({
        ok: true,
        data: {
            id_cita: "CITA-1",
            priorizacion_clinica: "Alta",
            priorizacion: 70,
            fecha_estimada_atencion: new Date(`${fechaCitaEditable}T00:00:00`)
        }
    });
});

async function openGestionMenu() {
    fireEvent.click(screen.getByRole("button", { name: /Gestionar/i }));
    await screen.findByRole("menuitem", { name: /Realizar solicitud/i });
}


function abrirFiltros() {
    fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
}

describe("RevisarSolicitudesView contexto de citas", () => {
    it("contexto: tras editar el usuario, reabrir Usuario usa los datos recargados", async () => {
        const usuarioActualizado = {
            ...solicitudAsociada.usuario,
            telefono: "9 1111 2222"
        };
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudAsociada,
                    citas: []
                }]
            }
        } as Awaited<ReturnType<typeof getOtrasSolicitudes>>).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudAsociada,
                    usuario: usuarioActualizado,
                    citas: []
                }]
            }
        } as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        vi.mocked(actualizarUsuario).mockResolvedValue({ ok: true } as Awaited<ReturnType<typeof actualizarUsuario>>);
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const contexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        fireEvent.click(within(contexto).getByRole("button", { name: "Usuario" }));
        const modal = await screen.findByRole("dialog", { name: "Editar usuario" });
        fireEvent.change(within(modal).getByDisplayValue("32 222 2222"), { target: { value: "9 1111 2222" } });
        fireEvent.submit(within(modal).getByRole("button", { name: "Guardar usuario" }).closest("form")!);
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Editar usuario" })).not.toBeInTheDocument());
        fireEvent.click(within(contexto).getByRole("button", { name: "Usuario" }));
        const modalReabierto = await screen.findByRole("dialog", { name: "Editar usuario" });
        expect(within(modalReabierto).getByDisplayValue("9 1111 2222")).toBeInTheDocument();
    });

    it("contexto: el cierre de cita usa el teléfono recargado del usuario", async () => {
        vi.mocked(getSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{ ...solicitudBase, usuario: solicitudAsociada.usuario }],
                total: 1,
                page: 1,
                pageSize: 100,
                totalPages: 1
            }
        } as unknown as Awaited<ReturnType<typeof getSolicitudes>>);
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudAsociada,
                    usuario: { ...solicitudAsociada.usuario, telefono: "9 1111 2222" },
                    citas: [{
                        id_cita: "CITA-1",
                        solicitud_id: "SOL-2",
                        estado_cita: "Sin llamadas",
                        observacion: null,
                        priorizacion_clinica: null,
                        fecha_estimada_atencion: null,
                        profesional: null,
                        prestacion: null,
                        gestor: null,
                        llamadas: [],
                        editable: true,
                        puedeRegistrarRechazo: true
                    }]
                }]
            }
        });
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const contexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        fireEvent.click(within(contexto).getByRole("button", { name: "Cerrar cita" }));
        const cierre = await screen.findByRole("dialog", { name: "Cierre administrativo de cita" });
        expect(within(cierre).getByText("Teléfonos: 9 1111 2222 · 9 8765 4321")).toBeInTheDocument();
    });

    it("contexto: muestra las acciones de solicitud y de cita pendiente editable", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudAsociada,
                    accion: "En espera de validación",
                    citas: [{
                        id_cita: "CITA-1",
                        solicitud_id: "SOL-2",
                        estado_cita: "Sin llamadas",
                        observacion: null,
                        priorizacion_clinica: "Alta",
                        fecha_estimada_atencion: null,
                        profesional: null,
                        prestacion: null,
                        gestor: null,
                        llamadas: [],
                        editable: true,
                        puedeRegistrarRechazo: true
                    }]
                }]
            }
        });
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const modal = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        for (const nombre of ["Realizar", "Rechazar", "Usuario", "Cerrar cita", "Editar prioridad", "Editar fecha estimada"]) {
            expect(within(modal).getByRole("button", { name: nombre })).toBeInTheDocument();
        }
    });

    it("contexto: muestra una cita cerrada sin botones de cita", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudAsociada,
                    citas: [{
                        id_cita: "CITA-CERRADA",
                        solicitud_id: "SOL-2",
                        estado_cita: "Cita Aceptada",
                        observacion: null,
                        priorizacion_clinica: "Alta",
                        fecha_estimada_atencion: null,
                        profesional: null,
                        prestacion: null,
                        gestor: null,
                        llamadas: [],
                        editable: true,
                        puedeRegistrarRechazo: true
                    }]
                }]
            }
        });
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const modal = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        expect(within(modal).getByText("Cita Aceptada")).toBeInTheDocument();
        for (const nombre of ["Cerrar cita", "Editar prioridad", "Editar fecha estimada"]) {
            expect(within(modal).queryByRole("button", { name: nombre })).not.toBeInTheDocument();
        }
    });

    it("contexto vacío: muestra el mensaje correspondiente", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({ ok: true, data: { solicitudes: [] } });
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        expect(await screen.findByText("No hay otras solicitudes ni citas en curso para este RUT en tu centro.")).toBeInTheDocument();
    });

    it("abre el cierre administrativo con los datos de la solicitud asociada y recarga al guardar", async () => {
        vi.mocked(getSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{ ...solicitudBase, usuario: solicitudAsociada.usuario }],
                total: 1,
                page: 1,
                pageSize: 100,
                totalPages: 1
            }
        } as unknown as Awaited<ReturnType<typeof getSolicitudes>>);
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        const cerrarCita = within(modalContexto).getByRole("button", { name: "Cerrar cita" });
        expect(cerrarCita).toHaveClass("bg-primary");
        expect(cerrarCita).not.toHaveClass("border-input");
        expect(within(modalContexto).queryByRole("button", { name: "Registrar llamada" })).not.toBeInTheDocument();
        fireEvent.click(cerrarCita);

        const modalLlamada = await screen.findByRole("dialog", { name: "Cierre administrativo de cita" });
        expect(within(modalLlamada).getByText("Paciente Asociada")).toBeInTheDocument();
        expect(within(modalLlamada).getByText("Nombre social: Social Asociada")).toBeInTheDocument();
        expect(within(modalLlamada).getByText("Teléfonos: 32 222 2222 · 9 8765 4321")).toBeInTheDocument();
        expect(within(modalLlamada).getByText("Correo: asociada@example.com")).toBeInTheDocument();
        expect(within(modalLlamada).queryByText("Juan Perez")).not.toBeInTheDocument();
        fireEvent.click(within(modalLlamada).getByRole("button", { name: "Cerrar cita" }));

        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Cierre administrativo de cita" })).not.toBeInTheDocument());
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
    });

    it("cierra el registro de rechazo y recarga el contexto si otro funcionario cerro la cita", async () => {
        vi.mocked(registrarLlamada).mockResolvedValue({ ok: false, error: ERROR_CITA_CERRADA } as never);
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        fireEvent.click(within(modalContexto).getByRole("button", { name: "Cerrar cita" }));
        const modalLlamada = await screen.findByRole("dialog", { name: "Cierre administrativo de cita" });
        fireEvent.click(within(modalLlamada).getByRole("button", { name: "Cerrar cita" }));

        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Cierre administrativo de cita" })).not.toBeInTheDocument());
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
    });

    it("no ofrece registrar rechazo si la cita editable no tiene permiso", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValue({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudBase,
                    id_solicitud: "SOL-2",
                    accion: "Realizar solicitud",
                    citas: [{
                    id_cita: "CITA-1",
                    solicitud_id: "SOL-2",
                    estado_cita: "Sin llamadas",
                    observacion: null,
                    priorizacion_clinica: "Alta",
                    fecha_estimada_atencion: new Date(`${fechaCitaEditable}T00:00:00`),
                    profesional: { nombre: "Medico" },
                    prestacion: { nombre_prestacion: "Consulta" },
                    gestor: null,
                    llamadas: [],
                    editable: true,
                    puedeRegistrarRechazo: false
                    }]
                }]
            }
        } as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        expect(within(modalContexto).queryByRole("button", { name: "Cerrar cita" })).not.toBeInTheDocument();
        expect(within(modalContexto).getByRole("button", { name: "Editar prioridad" })).toBeInTheDocument();
        expect(within(modalContexto).getByRole("button", { name: "Editar fecha estimada" })).toBeInTheDocument();
        expect(within(modalContexto).queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    });

    it("identifica al paciente con sus nombres legal y social", async () => {
        render(<RevisarSolicitudesView />);
        expect(await screen.findByText("Juan Perez")).toBeVisible();
        expect(screen.getByText("Nombre social: Social Perez")).toBeVisible();
    });

    it("abre otras solicitudes y citas con acciones condicionales", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledWith("12345678-5", "SOL-1"));
        expect(screen.getByText("Solicitudes y citas en curso")).toBeInTheDocument();
        expect(screen.getByText("CITA-1")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Editar prioridad" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Editar fecha estimada" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /^Editar$/i })).not.toBeInTheDocument();
        expect(screen.getByText("Validada")).toBeInTheDocument();
    });

    it("abre cada edicion en un dialogo que muestra solo su campo", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        fireEvent.click(within(modalContexto).getByRole("button", { name: "Editar prioridad" }));
        const modalPrioridad = await screen.findByRole("dialog", { name: /^Editar prioridad/ });
        expect(within(modalPrioridad).getByLabelText("Prioridad clinica")).toBeInTheDocument();
        expect(within(modalPrioridad).queryByLabelText("Fecha estimada")).not.toBeInTheDocument();
        fireEvent.click(within(modalPrioridad).getByRole("button", { name: "Cancelar" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: /^Editar prioridad/ })).not.toBeInTheDocument());

        fireEvent.click(within(modalContexto).getByRole("button", { name: "Editar fecha estimada" }));
        const modalFecha = await screen.findByRole("dialog", { name: /^Editar fecha estimada/ });
        expect(within(modalFecha).getByLabelText("Fecha estimada")).toBeInTheDocument();
        expect(within(modalFecha).queryByLabelText("Prioridad clinica")).not.toBeInTheDocument();
    });

    it("recarga y cierra al guardar una prioridad", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(1));

        fireEvent.click(within(modalContexto).getByRole("button", { name: "Editar prioridad" }));
        const modalPrioridad = await screen.findByRole("dialog", { name: /^Editar prioridad/ });
        fireEvent.click(within(modalPrioridad).getByRole("button", { name: "Guardar" }));

        await waitFor(() => expect(screen.queryByRole("dialog", { name: /^Editar prioridad/ })).not.toBeInTheDocument());
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
    });

    it("recarga sin cerrar cuando el servidor bloquea la fecha", async () => {
        vi.mocked(editarCita).mockResolvedValue({ ok: false, error: "La cita ya tiene llamadas registradas y no se puede modificar" });
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(1));

        fireEvent.click(within(modalContexto).getByRole("button", { name: "Editar fecha estimada" }));
        const modalFecha = await screen.findByRole("dialog", { name: /^Editar fecha estimada/ });
        fireEvent.click(within(modalFecha).getByRole("button", { name: "Guardar" }));

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("La cita ya tiene llamadas registradas y no se puede modificar"));
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
        expect(screen.getByRole("dialog", { name: /^Editar fecha estimada/ })).toBeInTheDocument();
    });

    it("no muestra acciones de edicion cuando la cita no es editable", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValue({
            ok: true,
            data: {
                solicitudes: [{
                    ...solicitudAsociada,
                    citas: [{
                    id_cita: "CITA-1",
                    solicitud_id: "SOL-2",
                    estado_cita: "Solo llamada de aviso",
                    observacion: null,
                    priorizacion_clinica: "Alta",
                    fecha_estimada_atencion: new Date(`${fechaCitaEditable}T00:00:00`),
                    profesional: { nombre: "Medico" },
                    prestacion: { nombre_prestacion: "Consulta" },
                    gestor: null,
                    llamadas: [],
                    editable: false,
                    puedeRegistrarRechazo: true
                    }]
                }]
            }
        } as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        expect(within(modalContexto).queryByRole("button", { name: "Editar prioridad" })).not.toBeInTheDocument();
        expect(within(modalContexto).queryByRole("button", { name: "Editar fecha estimada" })).not.toBeInTheDocument();
    });

    it.each([
        ["Realizar", "Realizar solicitud"],
        ["Rechazar", "Rechazar solicitud"],
        ["Usuario", "Editar usuario"]
    ])("abre %s sobre el modal de contexto y restaura el foco al cerrar", async (accion, titulo) => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValue({
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-2", accion: "En espera de validación", citas: [] }] }
        } as unknown as Awaited<ReturnType<typeof getOtrasSolicitudes>>);

        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        const botonAccion = within(modalContexto).getByRole("button", { name: accion });
        botonAccion.focus();
        fireEvent.click(botonAccion);

        const modalAccion = await screen.findByRole("dialog", { name: titulo });
        expect(modalContexto).toBeInTheDocument();
        expect(modalAccion).toHaveClass("z-[70]");
        expect(Array.from(document.querySelectorAll("[data-state='open']")).some((element) => element.classList.contains("z-[60]"))).toBe(true);

        fireEvent.click(within(modalAccion).getByRole("button", { name: "Cerrar" }));

        await waitFor(() => expect(screen.queryByRole("dialog", { name: titulo })).not.toBeInTheDocument());
        expect(modalContexto).toBeInTheDocument();
        expect(botonAccion).toHaveFocus();
    });

    it("mantiene el resumen de una gestión exitosa sobre el modal de contexto", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValue({
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-2", accion: "En espera de validación", citas: [] }] }
        } as unknown as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        vi.mocked(gestionarSolicitud).mockResolvedValue({
            ok: true,
            data: {
                solicitud: { id_solicitud: "SOL-2" },
                citasCreadas: 0,
                resumen: {
                    id_solicitud: "SOL-2",
                    rut_usuario: "12345678-5",
                    accion: "Rechazar solicitud",
                    razon_rechazo: "Otro",
                    observacion_rechazo: "Sin cupos",
                    citas: [
                        {
                            id_cita: "CITA-RESUMEN-1",
                            profesional: "Medico resumen",
                            prestacion: "Consulta resumen",
                            fecha_estimada_atencion: new Date("2026-10-15T00:00:00")
                        }
                    ]
                }
            }
        } as unknown as Awaited<ReturnType<typeof gestionarSolicitud>>);

        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        const botonRechazar = within(modalContexto).getByRole("button", { name: "Rechazar" });
        botonRechazar.focus();
        fireEvent.click(botonRechazar);

        const modalRechazo = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        const razon = within(modalRechazo).getByRole("combobox") as HTMLSelectElement;
        fireEvent.change(razon, { target: { value: razon.options[1].value } });
        fireEvent.click(within(modalRechazo).getByRole("button", { name: "Confirmar rechazo" }));

        const modalResumen = await screen.findByRole("dialog", { name: "Resumen de gestion" });
        expect(modalContexto).toBeInTheDocument();
        expect(modalResumen).toHaveClass("z-[70]");
        expect(modalResumen.querySelector('table[class*="min-w-["]')).toBeNull();
        expect(within(modalResumen).getByText("Medico resumen")).toBeInTheDocument();
        expect(within(modalResumen).getByText("Consulta resumen")).toBeInTheDocument();
        expect(within(modalResumen).getByText("15-10-2026")).toBeInTheDocument();

        fireEvent.click(within(modalResumen).getAllByRole("button", { name: "Cerrar" })[0]);
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Resumen de gestion" })).not.toBeInTheDocument());
        expect(modalContexto).toBeInTheDocument();
        expect(botonRechazar).toHaveFocus();
    });

    describe("observación de la cita en el resumen de gestión", () => {
        async function abrirResumen(observaciones: (string | null)[]) {
            vi.mocked(getOtrasSolicitudes).mockResolvedValue({
                ok: true,
                data: { solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-2", accion: "En espera de validación", citas: [] }] }
            } as unknown as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
            vi.mocked(gestionarSolicitud).mockResolvedValue({
                ok: true,
                data: {
                    solicitud: { id_solicitud: "SOL-2" },
                    citasCreadas: observaciones.length,
                    resumen: {
                        id_solicitud: "SOL-2",
                        rut_usuario: "12345678-5",
                        accion: "Realizar solicitud",
                        razon_rechazo: null,
                        observacion_rechazo: null,
                        citas: observaciones.map((observacion, i) => ({
                            id_cita: `CITA-${i + 1}`,
                            profesional: `Profesional ${i + 1}`,
                            prestacion: `Prestacion ${i + 1}`,
                            fecha_estimada_atencion: new Date("2026-12-30T00:00:00"),
                            observacion
                        }))
                    }
                }
            } as unknown as Awaited<ReturnType<typeof gestionarSolicitud>>);

            render(<RevisarSolicitudesView />);
            await screen.findByText("SOL-1");
            await openGestionMenu();
            fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
            const contexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
            fireEvent.click(within(contexto).getByRole("button", { name: "Rechazar" }));
            const rechazo = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
            const razon = within(rechazo).getByRole("combobox") as HTMLSelectElement;
            fireEvent.change(razon, { target: { value: razon.options[1].value } });
            fireEvent.click(within(rechazo).getByRole("button", { name: "Confirmar rechazo" }));

            const modal = await screen.findByRole("dialog", { name: "Resumen de gestion" });
            return { modal, texto: (within(modal).getByRole("textbox") as HTMLTextAreaElement).value };
        }

        it("muestra cada observación bajo su prestación y omite las vacías", async () => {
            const { modal, texto } = await abrirResumen(["AGENDAR SOLO EN LA MAÑANA", null]);

            const celda = within(modal).getByText("Prestacion 1").closest("td") as HTMLElement;
            expect(celda).toHaveTextContent("Observacion: AGENDAR SOLO EN LA MAÑANA");
            expect(within(modal).getByText("Prestacion 2").closest("td")).toHaveTextContent(/^Prestacion 2$/);
            expect(texto.split("\n").slice(3)).toEqual([
                "Citas asociadas:",
                "1. Profesional: Profesional 1 | Prestacion: Prestacion 1 | Fecha estimada: 30-12-2026",
                "   Observacion: AGENDAR SOLO EN LA MAÑANA",
                "2. Profesional: Profesional 2 | Prestacion: Prestacion 2 | Fecha estimada: 30-12-2026"
            ]);
        });

        it("muestra completa una observación larga, con ajuste de línea", async () => {
            const larga = "X".repeat(500);
            const { modal, texto } = await abrirResumen([larga]);

            const observacion = within(modal).getByText("Observacion:").parentElement as HTMLElement;
            expect(observacion).toHaveTextContent(`Observacion: ${larga}`);
            expect(observacion).toHaveClass("whitespace-pre-line", "[overflow-wrap:anywhere]");
            expect(texto).toContain(`   Observacion: ${larga}`);
        });
    });

    it("refresca el contexto de Otras solicitudes si la verificacion encuentra un conflicto", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValue({
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-2", accion: "En espera de validación", citas: [] }] }
        } as unknown as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        vi.mocked(verificarSolicitudPendiente).mockResolvedValueOnce({ ok: true, data: { pendiente: false, estado: "Rechazado" } });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(1));
        fireEvent.click(within(modalContexto).getByRole("button", { name: "Realizar" }));

        await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("Otro funcionario ya gestionó esta solicitud (Rechazado)"));
        expect(screen.queryByRole("dialog", { name: "Realizar solicitud" })).not.toBeInTheDocument();
        expect(modalContexto).toBeInTheDocument();
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
    });

    it("refresca el contexto de Otras solicitudes si el guardado encuentra un conflicto", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValue({
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-2", accion: "En espera de validación", citas: [] }] }
        } as unknown as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        vi.mocked(gestionarSolicitud).mockResolvedValueOnce({ ok: false, error: ERROR_SOLICITUD_NO_PENDIENTE });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(1));
        fireEvent.click(within(modalContexto).getByRole("button", { name: "Rechazar" }));

        const modalRechazo = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        const razon = within(modalRechazo).getByRole("combobox") as HTMLSelectElement;
        fireEvent.change(razon, { target: { value: "Otra" } });
        fireEvent.submit(within(modalRechazo).getByRole("button", { name: "Confirmar rechazo" }).closest("form")!);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(ERROR_SOLICITUD_NO_PENDIENTE));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Rechazar solicitud" })).not.toBeInTheDocument());
        expect(modalContexto).toBeInTheDocument();
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2));
    });
});

describe("RevisarSolicitudesView tabla compacta", () => {
    it("muestra una fila agrupando solicitud, paciente y tipo con motivo", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");

        expect(screen.getByRole("columnheader", { name: "Solicitud / Fecha" })).toBeInTheDocument();
        expect(screen.getByRole("columnheader", { name: "Paciente" })).toBeInTheDocument();
        expect(screen.getByRole("columnheader", { name: "Tipo / Motivo" })).toBeInTheDocument();
        expect(screen.queryByRole("columnheader", { name: "RUT" })).not.toBeInTheDocument();
        expect(screen.queryByRole("columnheader", { name: "Nombre usuario" })).not.toBeInTheDocument();

        expect(screen.getByText("Juan Perez")).toBeInTheDocument();
        expect(screen.getByText("12345678-5")).toBeInTheDocument();
        expect(screen.getByText("Atencion")).toBeInTheDocument();
        expect(screen.getByText("Control")).toBeInTheDocument();
    });

    it("muestra Sin motivo cuando la solicitud no tiene motivo", async () => {
        vi.mocked(getSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-3", motivo: null }], total: 1, page: 1, pageSize: 100, totalPages: 1 }
        } as unknown as Awaited<ReturnType<typeof getSolicitudes>>);

        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-3");
        expect(screen.getByText("Sin motivo")).toBeInTheDocument();
    });

    it("abre Gestionar como menu con las cuatro acciones", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();

        expect(screen.getByRole("menuitem", { name: /Realizar solicitud/i })).toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: /Rechazar solicitud/i })).toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: "Otras solicitudes y citas" })).toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: /Editar usuario/i })).toBeInTheDocument();
    });

    it("cada opcion de Gestionar abre su flujo principal", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));
        expect(await screen.findByRole("dialog", { name: "Realizar solicitud" })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));
        expect(await screen.findByRole("dialog", { name: "Rechazar solicitud" })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        await waitFor(() => expect(getOtrasSolicitudes).toHaveBeenCalledWith("12345678-5", "SOL-1"));
        const modalContexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        fireEvent.click(within(modalContexto).getByRole("button", { name: "Cerrar" }));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Solicitudes y citas en curso" })).not.toBeInTheDocument());

        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Editar usuario/i }));
        expect(await screen.findByRole("dialog", { name: /Editar usuario/i })).toBeInTheDocument();
    });

    it("muestra la descripcion de la solicitud al realizarla o rechazarla", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));
        const realizar = await screen.findByRole("dialog", { name: "Realizar solicitud" });
        expect(within(realizar).getByText("Descripción: Base")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));
        const rechazar = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        expect(within(rechazar).getByText("Descripción: Base")).toBeInTheDocument();
    });

    it("limita la observacion de rechazo a 350 caracteres y muestra su contador", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));

        const rechazar = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        const observacion = within(rechazar).getByRole("textbox") as HTMLTextAreaElement;
        expect(observacion).toHaveAttribute("maxLength", "350");
        expect(within(rechazar).getByText("0/350")).toBeInTheDocument();

        fireEvent.change(observacion, { target: { value: "a".repeat(350) } });
        expect(within(rechazar).getByText("350/350")).toBeInTheDocument();
    });

    it("muestra el orientador de la solicitud al realizarla", async () => {
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));

        const realizar = await screen.findByRole("dialog", { name: "Realizar solicitud" });
        expect(within(realizar).getByText("Orientador: Orientadora Uno")).toBeInTheDocument();
    });

    it("muestra el fallback de orientador al rechazar una solicitud sin registro", async () => {
        vi.mocked(getSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, orientador: null }], total: 1, page: 1, pageSize: 100, totalPages: 1 }
        } as unknown as Awaited<ReturnType<typeof getSolicitudes>>);
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));

        const rechazar = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        expect(within(rechazar).getByText("Orientador: Sin registro")).toBeInTheDocument();
    });

    it("usa el orientador de la solicitud contextual al realizar desde otras solicitudes", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: {
                solicitudes: [{ ...solicitudBase, id_solicitud: "SOL-2", accion: "En espera de validación", orientador: { nombre: "Orientador Contextual" }, citas: [] }]
            }
        } as unknown as Awaited<ReturnType<typeof getOtrasSolicitudes>>);
        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));
        const contexto = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        fireEvent.click(within(contexto).getByRole("button", { name: "Realizar" }));

        const realizar = await screen.findByRole("dialog", { name: "Realizar solicitud" });
        expect(within(realizar).getByText("Orientador: Orientador Contextual")).toBeInTheDocument();
        expect(within(realizar).queryByText("Orientador: Orientadora Uno")).not.toBeInTheDocument();
    });
});

describe("RevisarSolicitudesView guardado de usuario", () => {
    it("mantiene abierto el formulario y no recarga cuando actualizar usuario retorna un error de negocio", async () => {
        vi.mocked(actualizarUsuario).mockResolvedValue({ ok: false, error: "Centro no encontrado" } as Awaited<ReturnType<typeof actualizarUsuario>>);

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Editar usuario/i }));

        const modal = await screen.findByRole("dialog", { name: "Editar usuario" });
        fireEvent.submit(within(modal).getByRole("button", { name: "Guardar usuario" }).closest("form")!);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Centro no encontrado"));
        expect(screen.getByRole("dialog", { name: "Editar usuario" })).toBeInTheDocument();
        expect(within(modal).getByDisplayValue("Juan")).toBeInTheDocument();
        expect(toast.success).not.toHaveBeenCalled();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
    });
});

describe("RevisarSolicitudesView errores de acciones", () => {
    it("muestra el estado vacio solo cuando el listado responde con exito", async () => {
        vi.mocked(getSolicitudes).mockResolvedValueOnce({
            ok: true,
            data: { solicitudes: [], total: 0, page: 1, pageSize: 100, totalPages: 1 }
        });

        render(<RevisarSolicitudesView />);

        expect(await screen.findByText("No hay solicitudes en espera de validacion para los filtros actuales.")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("muestra el estado vacio del modal solo cuando el contexto responde con exito", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({ ok: true, data: { solicitudes: [] } });

        render(<RevisarSolicitudesView />);

        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        const modal = await screen.findByRole("dialog", { name: "Solicitudes y citas en curso" });
        expect(within(modal).getByText("No hay otras solicitudes ni citas en curso para este RUT en tu centro.")).toBeInTheDocument();
        expect(within(modal).queryByRole("alert")).not.toBeInTheDocument();
    });

    it("oculta el detalle tecnico cuando falla el listado", async () => {
        vi.mocked(getSolicitudes).mockRejectedValueOnce(new Error("detalle sensible"));

        render(<RevisarSolicitudesView />);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Error al consultar solicitudes"));
        expect(toast.error).not.toHaveBeenCalledWith("detalle sensible");
        expect(screen.getByRole("alert")).toHaveTextContent("Error al consultar solicitudes");
        expect(screen.queryByText("No hay solicitudes en espera de validacion para los filtros actuales.")).not.toBeInTheDocument();
    });

    it("muestra un error persistente de catalogos y permite reintentar", async () => {
        vi.mocked(getRevisionCatalogos).mockResolvedValueOnce({ ok: false, error: "Centro sin catalogos" });

        render(<RevisarSolicitudesView />);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Centro sin catalogos"));
        expect(await screen.findByText("SOL-1")).toBeInTheDocument();
        abrirFiltros();
        const panel = await screen.findByRole("dialog", { name: "Filtros" });
        expect(within(panel).getByRole("alert")).toHaveTextContent("No fue posible cargar los catalogos");
        expect(within(panel).getByRole("alert")).toHaveTextContent("Centro sin catalogos");

        fireEvent.click(screen.getByRole("button", { name: "Reintentar catalogos" }));

        await waitFor(() => expect(getRevisionCatalogos).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByText("No fue posible cargar los catalogos")).not.toBeInTheDocument());
    });

    it("mantiene el formulario de filtros usable cuando fallan los catalogos", async () => {
        vi.mocked(getRevisionCatalogos).mockResolvedValueOnce({ ok: false, error: "Centro sin catalogos" });

        render(<RevisarSolicitudesView />);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Centro sin catalogos"));
        abrirFiltros();
        const panel = await screen.findByRole("dialog", { name: "Filtros" });
        expect(within(panel).getByRole("button", { name: /^Buscar$/i })).toBeEnabled();
        expect(within(panel).getByText("RUT")).toBeInTheDocument();
    });

    it("mantiene la tabla visible mientras se recarga el listado", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");

        let responder: (valor: Awaited<ReturnType<typeof getSolicitudes>>) => void = () => undefined;
        vi.mocked(getSolicitudes).mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));
        abrirFiltros();
        fireEvent.click(await screen.findByRole("button", { name: /^Buscar$/i }));

        await waitFor(() => expect(screen.getByText("SOL-1").closest("[aria-busy]")).toHaveAttribute("aria-busy", "true"));
        expect(screen.queryByText("Consultando solicitudes...")).not.toBeInTheDocument();

        responder({ ok: true, data: { solicitudes: [], total: 0, page: 1, pageSize: 100, totalPages: 1 } });
        expect(await screen.findByText("No hay solicitudes en espera de validacion para los filtros actuales.")).toBeInTheDocument();
    });

    it("conserva la tabla y muestra el error cuando una recarga falla", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");

        vi.mocked(getSolicitudes).mockResolvedValueOnce({ ok: false, error: "No se pudo listar" });
        abrirFiltros();
        fireEvent.click(await screen.findByRole("button", { name: /^Buscar$/i }));

        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No se pudo listar"));
        expect(screen.getByText("SOL-1")).toBeInTheDocument();
    });

    it("muestra un error persistente del listado, nunca el vacio, y permite reintentar", async () => {
        vi.mocked(getSolicitudes).mockResolvedValueOnce({ ok: false, error: "No se pudo listar" });

        render(<RevisarSolicitudesView />);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo listar"));
        expect(screen.getByRole("alert")).toHaveTextContent("No fue posible cargar las solicitudes");
        expect(screen.getByRole("alert")).toHaveTextContent("No se pudo listar");
        expect(screen.queryByText("No hay solicitudes en espera de validacion para los filtros actuales.")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Reintentar solicitudes" }));

        expect(await screen.findByText("SOL-1")).toBeInTheDocument();
        expect(getSolicitudes).toHaveBeenCalledTimes(2);
    });

    it("muestra el error de relacionadas en el modal, nunca el vacio, y permite reintentar", async () => {
        vi.mocked(getOtrasSolicitudes).mockResolvedValueOnce({ ok: false, error: "No se pudo cargar el contexto" });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Otras solicitudes/i }));

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se pudo cargar el contexto"));
        const modal = screen.getByRole("dialog", { name: "Solicitudes y citas en curso" });
        expect(within(modal).getByRole("alert")).toHaveTextContent("No se pudo cargar el contexto");
        expect(within(modal).queryByText("No hay otras solicitudes ni citas en curso para este RUT en tu centro.")).not.toBeInTheDocument();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);

        fireEvent.click(within(modal).getByRole("button", { name: "Reintentar contexto" }));

        expect(await within(modal).findByText("CITA-1")).toBeInTheDocument();
        expect(getOtrasSolicitudes).toHaveBeenCalledTimes(2);
    });

    it("mantiene el formulario de rechazo y no recarga cuando la gestion retorna error", async () => {
        vi.mocked(gestionarSolicitud).mockResolvedValueOnce({ ok: false, error: "Solicitud ya gestionada" });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));
        const modal = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        const razon = within(modal).getByRole("combobox") as HTMLSelectElement;
        fireEvent.change(razon, { target: { value: "Otra" } });
        fireEvent.submit(within(modal).getByRole("button", { name: "Confirmar rechazo" }).closest("form")!);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Solicitud ya gestionada"));
        expect(screen.getByRole("dialog", { name: "Rechazar solicitud" })).toBeInTheDocument();
        expect(razon).toHaveValue("Otra");
        expect(toast.success).not.toHaveBeenCalled();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
    });

    it("mantiene el formulario de realizacion y no recarga cuando la gestion retorna error", async () => {
        vi.mocked(gestionarSolicitud).mockResolvedValueOnce({ ok: false, error: "Fecha fuera de rango" });
        const fecha = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));
        const modal = await screen.findByRole("dialog", { name: "Realizar solicitud" });
        const fechaInput = modal.querySelector('input[type="date"]') as HTMLInputElement;
        const selects = within(modal).getAllByRole("combobox") as HTMLSelectElement[];
        fireEvent.change(fechaInput, { target: { value: fecha } });
        fireEvent.change(selects[1], { target: { value: "Media" } });
        fireEvent.submit(within(modal).getByRole("button", { name: "Guardar gestion" }).closest("form")!);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Fecha fuera de rango"));
        expect(screen.getByRole("dialog", { name: "Realizar solicitud" })).toBeInTheDocument();
        expect(fechaInput).toHaveValue(fecha);
        expect(selects[1]).toHaveValue("Media");
        expect(toast.success).not.toHaveBeenCalled();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
    });
});

type RespuestaSolicitudes = Awaited<ReturnType<typeof getSolicitudes>>;

function respuestaCon(idSolicitud: string): RespuestaSolicitudes {
    return {
        ok: true,
        data: { solicitudes: [{ ...solicitudBase, id_solicitud: idSolicitud }], total: 1, page: 1, pageSize: 100, totalPages: 1 }
    } as unknown as RespuestaSolicitudes;
}

describe("RevisarSolicitudesView verificacion antes de gestionar", () => {
    it("no abre Realizar si otro funcionario ya la gestiono", async () => {
        vi.mocked(verificarSolicitudPendiente).mockResolvedValueOnce({ ok: true, data: { pendiente: false, estado: "Rechazado" } });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));

        await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("Otro funcionario ya gestionó esta solicitud (Rechazado)"));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
        expect(verificarSolicitudPendiente).toHaveBeenCalledWith("SOL-1");
        expect(screen.queryByRole("dialog", { name: "Realizar solicitud" })).not.toBeInTheDocument();
    });

    it("avisa cuando ya no esta disponible en el centro", async () => {
        vi.mocked(verificarSolicitudPendiente).mockResolvedValueOnce({ ok: true, data: { pendiente: false, estado: null } });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));

        await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("Esta solicitud ya no está disponible en tu centro"));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
        expect(screen.queryByRole("dialog", { name: "Rechazar solicitud" })).not.toBeInTheDocument();
    });

    it.each([
        ["ok: false", () => vi.mocked(verificarSolicitudPendiente).mockResolvedValueOnce({ ok: false, error: "x" })],
        ["un rechazo", () => vi.mocked(verificarSolicitudPendiente).mockRejectedValueOnce(new Error("red"))]
    ])("abre igual si la verificacion falla (%s)", async (_caso, preparar) => {
        preparar();

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));

        expect(await screen.findByRole("dialog", { name: "Realizar solicitud" })).toBeInTheDocument();
        expect(toast.warning).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
    });

    it("ignora una segunda pulsacion mientras verifica", async () => {
        let responder: (valor: Awaited<ReturnType<typeof verificarSolicitudPendiente>>) => void = () => undefined;
        vi.mocked(verificarSolicitudPendiente).mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        const rechazar = screen.getByRole("menuitem", { name: /Rechazar solicitud/i });
        fireEvent.click(rechazar);
        fireEvent.click(rechazar);

        expect(verificarSolicitudPendiente).toHaveBeenCalledTimes(1);

        await act(async () => responder({ ok: true, data: { pendiente: true, estado: "En Curso" } }));
        expect(await screen.findAllByRole("dialog", { name: "Rechazar solicitud" })).toHaveLength(1);
        expect(verificarSolicitudPendiente).toHaveBeenCalledTimes(1);

        // Tras la verificacion se libera el bloqueo.
        fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
        fireEvent.click(rechazar);
        await waitFor(() => expect(verificarSolicitudPendiente).toHaveBeenCalledTimes(2));
    });

    it("recarga con los filtros aplicados al responder la verificacion", async () => {
        let responder: (valor: Awaited<ReturnType<typeof verificarSolicitudPendiente>>) => void = () => undefined;
        vi.mocked(verificarSolicitudPendiente).mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));

        abrirFiltros();
        const panel = await screen.findByRole("dialog", { name: "Filtros" });
        fireEvent.change(within(panel).getAllByRole("textbox")[0], { target: { value: "99999999-9" } });
        fireEvent.click(within(panel).getByRole("button", { name: /^Buscar$/i }));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.getByText("SOL-1").closest("[aria-busy]")).toHaveAttribute("aria-busy", "false"));

        await act(async () => responder({ ok: true, data: { pendiente: false, estado: "Rechazado" } }));

        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(3));
        expect(vi.mocked(getSolicitudes).mock.calls[2][0]).toMatchObject({ rut: "99999999-9" });
    });

    it("cierra el modal y recarga si al guardar otro se adelanto", async () => {
        vi.mocked(gestionarSolicitud).mockResolvedValueOnce({ ok: false, error: ERROR_SOLICITUD_NO_PENDIENTE });

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Rechazar solicitud/i }));
        const modal = await screen.findByRole("dialog", { name: "Rechazar solicitud" });
        const razon = within(modal).getByRole("combobox") as HTMLSelectElement;
        fireEvent.change(razon, { target: { value: "Otra" } });
        fireEvent.submit(within(modal).getByRole("button", { name: "Confirmar rechazo" }).closest("form")!);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(ERROR_SOLICITUD_NO_PENDIENTE));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Rechazar solicitud" })).not.toBeInTheDocument());
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
        expect(toast.success).not.toHaveBeenCalled();
    });

    it("cierra Realizar y recarga si al guardar otro se adelanto", async () => {
        vi.mocked(gestionarSolicitud).mockResolvedValueOnce({ ok: false, error: ERROR_SOLICITUD_NO_PENDIENTE });
        const fecha = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: /Realizar solicitud/i }));
        const modal = await screen.findByRole("dialog", { name: "Realizar solicitud" });
        const selects = within(modal).getAllByRole("combobox") as HTMLSelectElement[];
        fireEvent.change(modal.querySelector('input[type="date"]') as HTMLInputElement, { target: { value: fecha } });
        fireEvent.change(selects[1], { target: { value: "Media" } });
        fireEvent.submit(within(modal).getByRole("button", { name: "Guardar gestion" }).closest("form")!);

        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Realizar solicitud" })).not.toBeInTheDocument());
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
    });
});

describe("RevisarSolicitudesView refresco automatico", () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    });

    afterEach(() => {
        vi.useRealTimers();
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    });

    async function avanzar(ms: number) {
        await act(async () => {
            await vi.advanceTimersByTimeAsync(ms);
        });
    }

    it("refresca en silencio cada 60 s sin mostrar errores", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");

        abrirFiltros();
        const panel = await screen.findByRole("dialog", { name: "Filtros" });
        fireEvent.change(within(panel).getAllByRole("textbox")[0], { target: { value: "12345678-5" } });
        fireEvent.click(within(panel).getByRole("button", { name: /^Buscar$/i }));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filtros" })).not.toBeInTheDocument());
        const filtrosAplicados = vi.mocked(getSolicitudes).mock.calls[1][0];
        expect(filtrosAplicados).toMatchObject({ rut: "12345678-5" });

        vi.mocked(getSolicitudes).mockClear();
        vi.mocked(getSolicitudes).mockResolvedValueOnce({ ok: false, error: "Fallo silencioso" });
        await avanzar(60_000);

        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(1));
        expect(getSolicitudes).toHaveBeenCalledWith(filtrosAplicados);
        expect(toast.error).not.toHaveBeenCalled();
        expect(screen.getByText("SOL-1")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(screen.getByText("SOL-1").closest("[aria-busy]")).toHaveAttribute("aria-busy", "false");

        vi.mocked(getSolicitudes).mockResolvedValueOnce(respuestaCon("SOL-9"));
        await avanzar(60_000);
        expect(await screen.findByText("SOL-9")).toBeInTheDocument();
    });

    it.each([
        ["rechazo", "Rechazar solicitud", "Rechazar solicitud"],
        ["otras solicitudes", "Otras solicitudes y citas", "Solicitudes y citas en curso"],
        ["editar usuario", "Editar usuario", "Editar usuario"]
    ])("no refresca con el modal de %s abierto", async (_nombre, menuItem, dialogo) => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");
        await openGestionMenu();
        fireEvent.click(screen.getByRole("menuitem", { name: menuItem }));
        await screen.findByRole("dialog", { name: dialogo });

        await avanzar(60_000 * 3);
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
    });

    it("no adelanta una carga normal en curso con una recarga silenciosa", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");

        let responderNormal: (valor: RespuestaSolicitudes) => void = () => undefined;
        vi.mocked(getSolicitudes).mockReturnValueOnce(new Promise((resolve) => (responderNormal = resolve)));
        abrirFiltros();
        const panel = await screen.findByRole("dialog", { name: "Filtros" });
        fireEvent.change(within(panel).getAllByRole("textbox")[0], { target: { value: "99999999-9" } });
        fireEvent.click(within(panel).getByRole("button", { name: /^Buscar$/i }));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filtros" })).not.toBeInTheDocument());

        // La recarga silenciosa no parte mientras la carga normal esta pendiente.
        await avanzar(60_000);
        expect(getSolicitudes).toHaveBeenCalledTimes(2);
        await act(async () => responderNormal(respuestaCon("SOL-NUEVA")));

        expect(await screen.findByText("SOL-NUEVA")).toBeInTheDocument();
        expect(screen.getByText("SOL-NUEVA").closest("[aria-busy]")).toHaveAttribute("aria-busy", "false");

        // La siguiente recarga silenciosa usa los filtros nuevos.
        await avanzar(60_000);
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(3));
        expect(vi.mocked(getSolicitudes).mock.calls[2][0]).toMatchObject({ rut: "99999999-9" });
    });

    it.each(["silenciosa primero", "normal primero"])(
        "una carga normal iniciada durante una silenciosa gana y apaga la carga (%s)",
        async (orden) => {
            render(<RevisarSolicitudesView />);
            await screen.findByText("SOL-1");

            let responderSilenciosa: (valor: RespuestaSolicitudes) => void = () => undefined;
            vi.mocked(getSolicitudes).mockReturnValueOnce(new Promise((resolve) => (responderSilenciosa = resolve)));
            await avanzar(60_000);
            expect(getSolicitudes).toHaveBeenCalledTimes(2);

            let responderNormal: (valor: RespuestaSolicitudes) => void = () => undefined;
            vi.mocked(getSolicitudes).mockReturnValueOnce(new Promise((resolve) => (responderNormal = resolve)));
            abrirFiltros();
            fireEvent.click(await screen.findByRole("button", { name: /^Buscar$/i }));
            await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(3));

            if (orden === "silenciosa primero") {
                await act(async () => responderSilenciosa(respuestaCon("SOL-VIEJA")));
                await act(async () => responderNormal(respuestaCon("SOL-NUEVA")));
            } else {
                await act(async () => responderNormal(respuestaCon("SOL-NUEVA")));
                await act(async () => responderSilenciosa(respuestaCon("SOL-VIEJA")));
            }

            expect(await screen.findByText("SOL-NUEVA")).toBeInTheDocument();
            expect(screen.queryByText("SOL-VIEJA")).not.toBeInTheDocument();
            expect(screen.getByText("SOL-NUEVA").closest("[aria-busy]")).toHaveAttribute("aria-busy", "false");
        }
    );

    it("descarta una recarga silenciosa obsoleta", async () => {
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-1");

        let responderSilenciosa: (valor: RespuestaSolicitudes) => void = () => undefined;
        vi.mocked(getSolicitudes).mockReturnValueOnce(new Promise((resolve) => (responderSilenciosa = resolve)));
        await avanzar(60_000);
        expect(getSolicitudes).toHaveBeenCalledTimes(2);

        vi.mocked(getSolicitudes).mockResolvedValueOnce(respuestaCon("SOL-NUEVA"));
        abrirFiltros();
        fireEvent.click(await screen.findByRole("button", { name: /^Buscar$/i }));
        expect(await screen.findByText("SOL-NUEVA")).toBeInTheDocument();

        await act(async () => responderSilenciosa(respuestaCon("SOL-VIEJA")));
        expect(screen.queryByText("SOL-VIEJA")).not.toBeInTheDocument();
        expect(screen.getByText("SOL-NUEVA")).toBeInTheDocument();
    });
});

describe("RevisarSolicitudesView búsqueda global", () => {
    function paginaCon(id: string, page: number, total = 301): RespuestaSolicitudes {
        return {
            ok: true,
            data: { solicitudes: [{ ...solicitudBase, id_solicitud: id }], total, page, pageSize: 100, totalPages: Math.ceil(total / 100) }
        } as unknown as RespuestaSolicitudes;
    }

    async function editarTexto(texto: string) {
        abrirFiltros();
        const panel = await screen.findByRole("dialog", { name: "Filtros" });
        const input = within(panel).getByRole("textbox", { name: "Buscar en descripción" });
        fireEvent.change(input, { target: { value: texto } });
        return { panel, input };
    }

    it("busca al enviar, vuelve a página 1 y usa filas y total del servidor", async () => {
        vi.mocked(getSolicitudes)
            .mockResolvedValueOnce(paginaCon("SOL-INI", 2))
            .mockResolvedValueOnce(paginaCon("SOL-REM", 1, 201));
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-INI");
        const { panel, input } = await editarTexto("Descripción en otra página");
        expect(input).toHaveAttribute("maxlength", "200");
        expect(within(panel).getByText("Busca en todas las páginas con los filtros actuales")).toBeInTheDocument();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("button", { name: "Filtros (1 activos)" })).not.toBeInTheDocument();
        fireEvent.click(within(panel).getByRole("button", { name: "Buscar" }));
        expect(await screen.findByText("SOL-REM")).toBeInTheDocument();
        expect(screen.queryByText("SOL-INI")).not.toBeInTheDocument();
        expect(screen.getByText("201 solicitudes encontradas. Pagina 1 de 3.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Filtros (1 activos)" })).toBeInTheDocument();
        expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ texto: "Descripción en otra página", page: 1 }));
    });

    it("pagina y refresca con el texto aplicado aunque el formulario tenga otro borrador", async () => {
        let visibilidad: DocumentVisibilityState = "visible";
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibilidad });
        try {
            vi.mocked(getSolicitudes)
                .mockResolvedValueOnce(paginaCon("SOL-INI", 1))
                .mockResolvedValueOnce(paginaCon("SOL-BUS", 1, 201))
                .mockResolvedValue(paginaCon("SOL-PAG2", 2, 201));
            render(<RevisarSolicitudesView />);
            await screen.findByText("SOL-INI");
            const { panel, input } = await editarTexto("aplicado");
            // El submit nativo es el mismo evento que produce Enter en este input.
            fireEvent.submit(input.closest("form")!);
            await screen.findByText("SOL-BUS");
            await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
            const borrador = await editarTexto("sin aplicar");
            expect(getSolicitudes).toHaveBeenCalledTimes(2);
            fireEvent.click(within(borrador.panel).getByRole("button", { name: "Cerrar" }));
            fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
            await screen.findByText("SOL-PAG2");
            expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ texto: "aplicado", page: 2 }));
            visibilidad = "hidden";
            fireEvent(document, new Event("visibilitychange"));
            visibilidad = "visible";
            fireEvent(document, new Event("visibilitychange"));
            await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(4));
            expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ texto: "aplicado", page: 2 }));
        } finally {
            Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
        }
    });

    it("limpia el texto y descarta la respuesta anterior que llega después", async () => {
        let resolverVieja!: (respuesta: RespuestaSolicitudes) => void;
        vi.mocked(getSolicitudes)
            .mockResolvedValueOnce(paginaCon("SOL-INI", 1))
            .mockResolvedValueOnce(paginaCon("SOL-APL", 1))
            .mockReturnValueOnce(new Promise((resolve) => { resolverVieja = resolve; }))
            .mockResolvedValueOnce(paginaCon("SOL-LIMP", 1, 2));
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-INI");
        const primera = await editarTexto("aplicada");
        fireEvent.click(within(primera.panel).getByRole("button", { name: "Buscar" }));
        await screen.findByText("SOL-APL");
        const segunda = await editarTexto("consulta vieja");
        fireEvent.click(within(segunda.panel).getByRole("button", { name: "Buscar" }));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(3));
        fireEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
        await screen.findByText("SOL-LIMP");
        await act(async () => resolverVieja(paginaCon("SOL-VIEJA", 1, 999)));
        expect(screen.queryByText("SOL-VIEJA")).not.toBeInTheDocument();
        expect(screen.getByText("SOL-LIMP")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();
        expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ texto: "", page: 1 }));
        const limpia = await editarTexto("");
        expect(within(limpia.panel).getByRole("textbox", { name: "Buscar en descripción" })).toHaveValue("");
    });

    it("conserva última tabla y contador aplicado cuando una nueva búsqueda falla", async () => {
        vi.mocked(getSolicitudes)
            .mockResolvedValueOnce(paginaCon("SOL-INI", 1))
            .mockResolvedValueOnce(paginaCon("SOL-APL", 1, 201))
            .mockResolvedValueOnce({ ok: false, error: "No fue posible buscar" });
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-INI");
        const primera = await editarTexto("aplicada");
        fireEvent.click(within(primera.panel).getByRole("button", { name: "Buscar" }));
        await screen.findByText("SOL-APL");
        const segunda = await editarTexto("");
        fireEvent.click(within(segunda.panel).getByRole("button", { name: "Buscar" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("No fue posible buscar");
        expect(toast.error).toHaveBeenCalledWith("No fue posible buscar");
        expect(screen.getByText("SOL-APL")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Filtros (1 activos)" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Reintentar solicitudes" }));
        await waitFor(() => expect(getSolicitudes).toHaveBeenCalledTimes(4));
        expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ texto: "aplicada" }));
    });
});

describe("RevisarSolicitudesView orden de página", () => {
    const filasOrdenables = [
        { ...solicitudBase, id_solicitud: "SOL-MEDIA", fecha_inicio: new Date("2026-12-31T12:00:00Z"), tipoSolicitud: { nombre_tipo_solicitud: "Ñandú" } },
        { ...solicitudBase, id_solicitud: "SOL-NUEVA", fecha_inicio: new Date("2027-01-01T12:00:00Z"), tipoSolicitud: { nombre_tipo_solicitud: "Árbol" } },
        { ...solicitudBase, id_solicitud: "SOL-ANTIGUA", fecha_inicio: new Date("2026-11-30T12:00:00Z"), tipoSolicitud: null }
    ];

    function paginaOrdenable(filas: typeof filasOrdenables, page = 1): RespuestaSolicitudes {
        return { ok: true, data: { solicitudes: filas, total: 201, page, pageSize: 100, totalPages: 3 } } as unknown as RespuestaSolicitudes;
    }

    function idsVisibles(): string[] {
        return within(screen.getByRole("table")).getAllByRole("row").slice(1)
            .map((fila) => within(fila).getByRole("button", { name: "Copiar codigo completo" }).getAttribute("title") ?? "");
    }

    it("cicla fecha y tipo sobre las filas descargadas conservando total y sin consultar al servidor", async () => {
        vi.mocked(getSolicitudes).mockResolvedValue(paginaOrdenable(filasOrdenables));
        render(<RevisarSolicitudesView />);
        await screen.findByText("SOL-MEDIA");
        expect(screen.getByText("Ordena esta página")).toBeVisible();
        expect(idsVisibles()).toEqual(["SOL-MEDIA", "SOL-NUEVA", "SOL-ANTIGUA"]);
        const fecha = screen.getByRole("button", { name: "Solicitud / Fecha" });
        fireEvent.click(fecha);
        expect(idsVisibles()).toEqual(["SOL-ANTIGUA", "SOL-MEDIA", "SOL-NUEVA"]);
        fireEvent.click(fecha);
        expect(idsVisibles()).toEqual(["SOL-NUEVA", "SOL-MEDIA", "SOL-ANTIGUA"]);
        fireEvent.click(fecha);
        expect(idsVisibles()).toEqual(["SOL-MEDIA", "SOL-NUEVA", "SOL-ANTIGUA"]);

        const tipo = screen.getByRole("button", { name: "Tipo / Motivo" });
        fireEvent.click(tipo);
        expect(idsVisibles()).toEqual(["SOL-NUEVA", "SOL-MEDIA", "SOL-ANTIGUA"]);
        fireEvent.click(tipo);
        expect(idsVisibles()).toEqual(["SOL-MEDIA", "SOL-NUEVA", "SOL-ANTIGUA"]);
        fireEvent.click(tipo);
        expect(idsVisibles()).toEqual(["SOL-MEDIA", "SOL-NUEVA", "SOL-ANTIGUA"]);
        expect(screen.getByText("201 solicitudes encontradas. Pagina 1 de 3.")).toBeVisible();
        expect(getSolicitudes).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("columnheader", { name: "Paciente" }).querySelector("button")).toBeNull();
        expect(screen.getByRole("columnheader", { name: "Prioridad" }).querySelector("button")).toBeNull();
    });

    it("conserva el criterio al recibir otra página y refrescar, y Limpiar restaura el orden recibido", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
        try {
            vi.mocked(getSolicitudes)
                .mockResolvedValueOnce(paginaOrdenable(filasOrdenables))
                .mockResolvedValueOnce(paginaOrdenable(filasOrdenables))
                .mockResolvedValueOnce(paginaOrdenable([
                    { ...filasOrdenables[0], id_solicitud: "SOL-MEDIA-PAGINA" },
                    { ...filasOrdenables[1], id_solicitud: "SOL-NUEVA-PAGINA" }
                ], 2))
                .mockResolvedValueOnce(paginaOrdenable([
                    { ...filasOrdenables[2], id_solicitud: "SOL-ANTIGUA-REFRESCO" },
                    { ...filasOrdenables[1], id_solicitud: "SOL-NUEVA-REFRESCO" }
                ], 2))
                .mockResolvedValueOnce(paginaOrdenable(filasOrdenables));
            render(<RevisarSolicitudesView />);
            await screen.findByText("SOL-MEDIA");
            abrirFiltros();
            const panel = await screen.findByRole("dialog", { name: "Filtros" });
            fireEvent.change(within(panel).getByRole("textbox", { name: "Buscar en descripción" }), { target: { value: "control" } });
            fireEvent.click(within(panel).getByRole("button", { name: "Buscar" }));
            await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filtros" })).not.toBeInTheDocument());
            fireEvent.click(screen.getByRole("button", { name: "Solicitud / Fecha" }));
            fireEvent.click(screen.getByRole("button", { name: "Solicitud / Fecha" }));
            fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
            await screen.findByTitle("SOL-MEDIA-PAGINA");
            let filas = screen.getAllByRole("row").slice(1);
            expect(within(filas[0]).getByTitle("SOL-NUEVA-PAGINA")).toBeVisible();
            expect(screen.queryByTitle("SOL-ANTIGUA")).not.toBeInTheDocument();
            expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));

            await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
            await screen.findByTitle("SOL-NUEVA-REFRESCO");
            filas = screen.getAllByRole("row").slice(1);
            expect(within(filas[0]).getByTitle("SOL-NUEVA-REFRESCO")).toBeVisible();
            expect(screen.getByRole("columnheader", { name: "Solicitud / Fecha" })).toHaveAttribute("aria-sort", "descending");
            expect(screen.getByText("201 solicitudes encontradas. Pagina 2 de 3.")).toBeVisible();
            expect(getSolicitudes).toHaveBeenCalledTimes(4);
            expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, texto: "control" }));
            expect(vi.mocked(getSolicitudes).mock.calls[3][0]).not.toHaveProperty("orden");

            fireEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
            await screen.findByText("SOL-MEDIA");
            expect(idsVisibles()).toEqual(["SOL-MEDIA", "SOL-NUEVA", "SOL-ANTIGUA"]);
            expect(screen.getByRole("columnheader", { name: "Solicitud / Fecha" })).toHaveAttribute("aria-sort", "none");
            expect(getSolicitudes).toHaveBeenCalledTimes(5);
            expect(getSolicitudes).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, texto: "" }));
        } finally {
            vi.useRealTimers();
        }
    });
});
