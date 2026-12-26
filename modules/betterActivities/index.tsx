/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en BetterActivities de Vendicated, D3SOX, Arjix, AutumnVN, thororen e IllusiuonOfLiving (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import "./styles.css";

import { createRoot } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue } from "../compartido/settingsAdapter";
import { settings } from "./settings";
import { AccountPanelActivities } from "./patch-helpers/accountPanel";
import { patchActivityList } from "./patch-helpers/activityList";
import { showAllActivitiesComponent } from "./patch-helpers/popout";
import type { CordyModule } from "../types";

let accountPanelRoot: ReturnType<typeof createRoot> | undefined;
let accountPanelContainer: HTMLDivElement | undefined;

function mountAccountPanelActivities() {
    if (accountPanelRoot)
        return;

    const container = document.createElement("div");
    container.className = "vc-bactivities-root";

    (document.body ?? document.documentElement).appendChild(container);

    accountPanelContainer = container;
    accountPanelRoot = createRoot(container);

    accountPanelRoot.render(<AccountPanelActivities />);
}

function unmountAccountPanelActivities() {
    accountPanelRoot?.unmount();
    accountPanelRoot = undefined;

    accountPanelContainer?.remove();
    accountPanelContainer = undefined;
}

export { patchActivityList, showAllActivitiesComponent };

export const betterActivitiesPatches = [
    {
        find: '"ActivityStatus"),',
        replacement: [
            {
                match: /(?<=className:\i,children:\[).*?(?=\i\(.{0,4}\),\i&&)/,
                replace: "",
                predicate: () => isCordySettingTrue("enableBetterActivities") && settings.store.removeGameActivityStatus
            },
            {
                match: /(?<=className:\i,children:\[\i\(.{0,15}\),)null.*?tooltipClassName:\i\}\),/,
                replace: "",
                predicate: () => isCordySettingTrue("enableBetterActivities") && settings.store.removeGameActivityStatus
            },
            {
                match: /(?<=hideTooltip:.{0,4}}=(\i).*?{}\))\]/g,
                replace: ",$self.patchActivityList($1)]",
                predicate: () => isCordySettingTrue("enableBetterActivities") && settings.store.memberList
            }
        ]
    },
    {
        find: '"UserProfilePopout");',
        replacement: {
            match: /((\i)=.{0,10}(\i)\.id\).*?)(\(0,\i\.jsxs?.{0,150}onClose:\i\}\))(?=.{0,30}userId:\i\.id)/,
            replace: "$1$self.showAllActivitiesComponent({ activity: $2, user: $3 }, () => $4)"
        }
    }
];

export const betterActivitiesModule: CordyModule = {
    id: "betterActivities",
    name: "BetterActivities",
    description: "Muestra iconos de actividad en la lista de miembros, un carrusel con todas las actividades en los perfiles y el panel de actividades de la cuenta.",
    settingKey: "enableBetterActivities",
    conflicts: [
        {
            plugin: "BetterActivities",
            severity: "danger",
            reason: "El plugin individual BetterActivities hace exactamente lo mismo y ambos podrían duplicar iconos y tarjetas de actividad.",
            advice: "Desactiva uno de los dos; se recomienda mantener solo uno activo para evitar parches duplicados."
        },
        {
            plugin: "MemberListActivities",
            severity: "warning",
            reason: "MemberListActivities es el nombre anterior de BetterActivities y muestra iconos de actividad en la lista de miembros.",
            advice: "Desactiva MemberListActivities si usas el módulo BetterActivities de Cordy."
        },
        {
            plugin: "UserVoiceShow",
            severity: "info",
            reason: "UserVoiceShow también añade indicadores visuales en la lista de miembros; pueden convivir, pero la lista puede quedar más cargada.",
            advice: "Si notas solapamientos visuales, desactiva uno de los dos."
        }
    ],
    start() {
        mountAccountPanelActivities();
    },
    stop() {
        unmountAccountPanelActivities();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableBetterActivities"
                description="Actividades mejoradas: iconos en la lista de miembros, todas las actividades en perfiles y panel de actividades de la cuenta."
                authors="Vendicated, D3SOX, Arjix, AutumnVN, thororen e IllusiuonOfLiving"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "Los parches de la lista de miembros y del estado de actividad se aplican al iniciar Cordy; si cambias su activación con Discord abierto, recarga Discord para aplicar o quitar esos parches. El popout de perfil responde al cambio al instante.",
                    "Las opciones detalladas (tamaño de icono, destacar Spotify/Twitch, GIF, tooltips y estilo) están en los ajustes de Cordy."
                ]}
            />
        );
    }
};
