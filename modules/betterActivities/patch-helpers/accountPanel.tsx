/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en BetterActivities de Vendicated y colaboradores (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import {
    PresenceStore,
    ReactDOM,
    useEffect,
    useState,
    useStateFromStores,
    UserStore
} from "@webpack/common";

import { useCordyModuleActive } from "../../compartido/settingsAdapter";
import { showAllActivitiesComponent as ShowAllActivities } from "./popout";

export function AccountPanelActivities() {
    const active = useCordyModuleActive("enableBetterActivities");
    const user = useStateFromStores(
        [UserStore],
        () => UserStore.getCurrentUser()
    );

    const [target, setTarget] = useState<HTMLElement | null>(null);

    const activities = useStateFromStores(
        [PresenceStore],
        () => user
            ? PresenceStore.getActivities(user.id).filter(
                activity => activity != null && activity.type !== 4
            )
            : []
    );

    useEffect(() => {
        if (!active) {
            setTarget(null);
            return;
        }

        let mount: HTMLElement | null = null;

        const findBody = () => {
            const popout = document.querySelector<HTMLElement>(
                '[class*="popoutContainer"][class*="accountPopout"]'
            );

            const body = popout?.querySelector<HTMLElement>(
                '[class*="body_nitlyF"]'
            );

            if (!body) return;

            const anchor = body.querySelector<HTMLElement>(
                '[class*="editProfileButton"]'
            );

            if (!anchor) return;

            if (mount?.isConnected && mount.parentElement === body)
                return;

            mount?.remove();

            mount = document.createElement("div");
            mount.className = "vc-bactivities-account-panel";

            body.insertBefore(mount, anchor);
            setTarget(mount);
        };

        findBody();

        const observer = new MutationObserver(findBody);

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        return () => {
            observer.disconnect();
            mount?.remove();
            mount = null;
            setTarget(null);
        };
    }, [active]);

    if (!active || !user || !activities.length || !target?.isConnected)
        return null;

    return ReactDOM.createPortal(
        <ShowAllActivities activity={activities[0]} user={user} />,
        target
    );
}
