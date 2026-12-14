/**
 * `@atc/auth/notifier` — l'expéditeur Slack de la plateforme.
 *
 * UN SEUL ROBOT, UNE SEULE COPIE DE CE CODE
 *   Le robot s'appelle `my.ATC` et parle au nom de la plateforme, pas d'une
 *   de ses applications. Un robot par application, ce serait huit jetons à
 *   poser, huit identités dans l'espace Slack, et huit copies de ce fichier
 *   qui divergeraient. C'est le raisonnement du §7 du contrat sur le
 *   catalogue, appliqué aux notifications.
 *
 *   Ce module vit donc dans le paquet partagé, et non dans my.Admin où il est
 *   né. Une application qui veut notifier pose un message en base par
 *   `notif.poser(...)` et appelle `notifier(client)` : elle n'écrit pas une
 *   ligne de code d'envoi.
 *
 * POURQUOI SLACK PLUTÔT QUE LE COURRIEL
 *   La plateforme ne sait pas expédier de courriel — pas de SMTP, pas de
 *   fonction Edge, et les portées Microsoft accordées n'incluent pas
 *   `Mail.Send`. Slack, lui, est déjà en place, et les comptes de l'espace
 *   ATRAIT portent exactement les mêmes adresses que la plateforme : la
 *   correspondance se fait par `users.lookupByEmail`, sans table à tenir.
 *
 * CE QUI PART, ET CE QUI NE PART PAS
 *   Un message s'adresse à UNE PERSONNE ou à UN CANAL, jamais aux deux : la
 *   contrainte est dans le schéma (0154). Une personne se résout par son
 *   adresse ; un canal s'adresse par son nom.
 *
 *   Le texte est écrit EN BASE par l'application qui pose le message — elle
 *   seule sait ce qu'elle peut dire. Celui des congés (`rh.message_slack`) ne
 *   contient ni type d'absence, ni motif, ni commentaire : seulement qui,
 *   quand, ce qu'on attend, et un lien. Slack est un tiers ; un « Maladie »
 *   qui y passerait serait une donnée de santé sortie du système.
 *
 * L'ÉCHEC SE CONSIGNE, ET NE COÛTE RIEN À L'ACTION
 *   Un envoi raté incrémente `tentatives` et garde la raison. Au bout de
 *   cinq, le message sort de la file et s'affiche à l'écran — avant, un échec
 *   répété repartait indéfiniment sans que personne ne le sache. Et il ne
 *   fait JAMAIS échouer l'action qui l'a déclenché : on ne refuse pas un
 *   congé parce que Slack est en panne.
 *
 * IL FAUT UN CLIENT PRIVILÉGIÉ, ET CE N'EST PLUS AU CHOIX (11/12/2026)
 *   Ce module ne crée pas son client Supabase — un `import` de `next/headers`
 *   ici rendrait le module inutilisable hors d'une requête. Mais l'identité
 *   sous laquelle on expédie, elle, est tranchée : `envoyerEnAttente` exige un
 *   client `service_role`.
 *
 *   La raison est que vider la file demande de LIRE le texte de messages
 *   adressés à d'autres personnes. Tant que chaque application la vidait avec
 *   la session de la personne connectée, `public.notif_file()` devait être
 *   exécutable par `authenticated` : n'importe qui sur la plateforme pouvait
 *   lire deux jours de file. C'est le constat ACC-02 de l'audit du 11/12, et
 *   la migration 0233 a retiré ce droit.
 *
 *   Un seul projet détient la clé — le portail — et c'est lui qui appelle
 *   cette fonction, depuis `mc-hub/src/lib/notif.ts`. Une application qui veut
 *   notifier pose son message en base et demande
 *   `POST /api/notif/vider` au portail, depuis le navigateur de la personne,
 *   en chemin relatif : rien à configurer, aucune clé à détenir, et elle ne
 *   voit pas un seul message.
 *
 *   `notifier(client)` a donc disparu — elle prenait le client de la session
 *   appelante, ce qui est exactement ce qu'on ferme. Sa suppression est
 *   volontairement une RUPTURE : une application qui monte cette version sans
 *   changer son appel ne compile plus, au lieu de notifier en silence par un
 *   chemin qu'on a condamné.
 */
/** Le strict nécessaire : ce que le module appelle sur le client Supabase. */
export type ClientNotif = {
    rpc: (nom: string, args?: Record<string, unknown>) => PromiseLike<{
        data: unknown;
        error: {
            message: string;
        } | null;
    }>;
};
/**
 * Le jeton, débarrassé de ce qui l'entoure.
 *
 * Un copier-coller emporte presque toujours un retour à la ligne — Vercel l'a
 * signalé à la pose. Un `\n` dans un en-tête HTTP ne produit pas une erreur
 * d'authentification : il fait LEVER la requête, avec un message qui ne parle
 * pas de Slack. Autant le retirer ici, une fois, plutôt que de compter sur un
 * collage propre à chaque rotation du jeton.
 */
export declare function jetonPropre(): {
    jeton: string;
} | {
    probleme: string;
};
/**
 * Vide la file des messages en attente.
 *
 * ⚠️ `supabase` DOIT être un client `service_role`. Depuis la migration 0233,
 * `public.notif_file()` n'est plus exécutable par `authenticated` : un client
 * de session repart ici avec « permission denied » et zéro message envoyé,
 * sans que rien ne casse à l'écran — donc sans que personne ne le voie. Le
 * seul appelant légitime est `viderLaFile()` du portail.
 *
 * N'est jamais attendue par l'utilisateur : Slack peut prendre son temps.
 */
export declare function envoyerEnAttente(supabase: ClientNotif): Promise<{
    envoyes: number;
    raison?: string;
}>;
/**
 * Un essai, pour savoir si la chaîne tient de bout en bout.
 *
 * Elle a quatre maillons — le jeton, l'authentification, la résolution de
 * l'adresse, l'envoi — et un échec à n'importe lequel donne la même liste vide
 * si on ne les sépare pas. Cette fonction les éprouve dans l'ordre et dit
 * LEQUEL a cédé.
 */
export declare function essaiSlack(email: string): Promise<{
    ok: boolean;
    etape: string;
    detail: string;
}>;
