// Static help-guide content ported 1:1 from the UI_maquette/*_supervision_view5.htm
// (and04_view4/09_view4/11_view6/15_view3) guides — see tools/port_aide_guides.py.
// Trusted repository content only (no user input) — rendered via v-html.
// GENERATED FILE — regenerate with tools/convert_aide_maquette.py if the maquette changes.

/**
 * Guide domains accepted by SupervisionHelpGuide's `domain` prop.
 *
 * `performance` and `capacity` are the two guides in scope for this phase. The other
 * domains are already passed by their own pages (SupervisionFiles, SupervisionBackups…)
 * and fall back to the performance guide until their content is ported — the union must
 * cover every caller or vue-tsc rejects the template attribute.
 *
 * - `performance` → UI_maquette/02_supervision_view5.htm (ported below)
 * - `capacity`    → UI_maquette/03_supervision_view5.htm (port pending, see HELP_GUIDE_HTML)
 */
export type HelpGuideDomain =
  | 'performance'
  | 'capacity'
  | 'files'
  | 'backups'
  | 'locks'
  | 'jobs'
  | 'objects'
  | 'licences'
  | 'oracle_alerts'
  | 'recommendations'
  | 'logging'
  | 'processes'
  | 'waits'
  | 'security'

export const HELP_SECTION_HTML: Record<string, string> = {
  glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">SGA (System Global Area)</p><p class="gterm-d">Zone mémoire partagée par tous les processus Oracle. Contient le Buffer Cache (blocs de données), le Shared Pool (plans SQL, dictionnaire) et le Redo Log Buffer. Dimensionnée par SGA_TARGET ou MEMORY_TARGET. Consultable via V$SGA et V$SGASTAT.</p></div><div class="gterm-card"><p class="gterm-t">PGA (Program Global Area)</p><p class="gterm-d">Zone mémoire privée de chaque processus serveur Oracle. Utilisée pour les tris (sort area), jointures hash et opérations temporaires. Dimensionnée par PGA_AGGREGATE_TARGET. Usage consultable via V$PROCESS (pga_alloc_mem) et V$PGA_TARGET_ADVICE.</p></div><div class="gterm-card"><p class="gterm-t">Buffer Cache</p><p class="gterm-d">Sous-composant majeur de la SGA stockant les blocs de données en mémoire (8 Ko par défaut). Un Hit Ratio &gt; 95% (V$SYSSTAT : consistent gets vs physical reads) signifie que la plupart des lectures évitent le disque. Dimensionné par DB_CACHE_SIZE.</p></div><div class="gterm-card"><p class="gterm-t">Library Cache</p><p class="gterm-d">Sous-composant du Shared Pool stockant les plans d'exécution SQL analysés (curseurs partagés). Un bon ratio de réutilisation évite les hard parse coûteux. Consultable via V$LIBRARYCACHE. Les requêtes non paramétrées (littéraux) fragmentent le Library Cache.</p></div><div class="gterm-card"><p class="gterm-t">Hit Ratio (Taux de succès)</p><p class="gterm-d">Pourcentage de demandes satisfaites depuis le cache mémoire sans accès disque. Objectif : &gt; 95% pour le Buffer Cache (V$SYSSTAT), &gt; 99% pour le Library Cache. Un ratio bas indique un sous-dimensionnement mémoire ou des requêtes mal optimisées.</p></div><div class="gterm-card"><p class="gterm-t">Wait Class</p><p class="gterm-d">Classification Oracle des événements d'attente en 11 catégories : User I/O, System I/O, Concurrency, Application, Configuration, Network, Commit, Administrative, Scheduler, Cluster, Other. Visible dans V$SESSION (wait_class) et V$SYSTEM_EVENT.</p></div><div class="gterm-card"><p class="gterm-t">DB Time</p><p class="gterm-d">Temps total passé par Oracle à traiter les requêtes utilisateurs. Formule : DB Time = CPU Time + Wait Time. Métrique principale de charge dans V$SYS_TIME_MODEL. Un DB Time élevé avec beaucoup de Wait Time indique que la base attend plus qu'elle ne travaille.</p></div><div class="gterm-card"><p class="gterm-t">Sessions</p><p class="gterm-d">Connexions utilisateur à la base de données, visibles dans V$SESSION. Chaque session consomme de la PGA et un slot PROCESSES. Le paramètre SESSIONS (≈ 1.5 × PROCESSES + 22) limite le maximum. ORA-00018 si la limite est atteinte.</p></div><div class="gterm-card"><p class="gterm-t">Transactions Par Seconde (TPS)</p><p class="gterm-d">Nombre de COMMIT/ROLLBACK par seconde, mesurable via V$SYSMETRIC (metric_name = 'User Transaction Per Sec'). Indicateur clé de l'activité transactionnelle. Un TPS à 0 signifie une base au repos. Un pic soudain peut signaler un batch non planifié.</p></div><div class="gterm-card"><p class="gterm-t">AWR (Automatic Workload Repository)</p><p class="gterm-d">Référentiel Oracle collectant automatiquement les statistiques de performance toutes les 60 minutes (MMON). Les rapports AWR (@?/rdbms/admin/awrrpt.sql) sont la référence pour l'analyse de performance. Nécessite le Diagnostics Pack (licence).</p></div><div class="gterm-card"><p class="gterm-t">Redo Log Buffer</p><p class="gterm-d">Tampon circulaire en SGA enregistrant toutes les modifications (DML) avant écriture par LGWR dans les Redo Logs sur disque. Taille typique : quelques MB (LOG_BUFFER). Rarement un goulot sauf si très sous-dimensionné — le wait event 'log buffer space' le signale.</p></div><div class="gterm-card"><p class="gterm-t">Hard Parse vs Soft Parse</p><p class="gterm-d">Hard Parse = analyse complète d'une requête SQL (syntaxe, sémantique, plan d'exécution) — coûteux en CPU et latches. Soft Parse = réutilisation d'un plan du Library Cache — rapide. Objectif : ratio Soft Parse &gt; 95%. Les requêtes avec littéraux forcent des hard parse.</p></div></div>`,
  what: `<p class="gp">La performance Oracle mesure la capacité de la base de données à répondre rapidement et efficacement aux requêtes des utilisateurs. Elle repose sur l'équilibre entre les ressources mémoire, CPU, I/O disque et le nombre de sessions concurrentes.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Mémoire — SGA et PGA</h5><p class="gp">La SGA (System Global Area) est la mémoire partagée entre tous les processus : Buffer Cache pour les données, Shared Pool pour les plans SQL, Redo Log Buffer pour les transactions. La PGA (Program Global Area) est privée à chaque session pour les tris et hash joins. Un Buffer Cache Hit Ratio &gt; 95% indique un bon dimensionnement.</p></div><div class="ginfo green"><h5 class="gh5">CPU et I/O — Les ressources physiques</h5><p class="gp">Les processus Oracle consomment du CPU pour exécuter le SQL. Un CPU &gt; 90% allonge les temps de réponse et génère des files d'attente. Les I/O disque sont 100 à 1000 fois plus lents que la mémoire — le Buffer Cache existe pour minimiser ces accès. La latence I/O cible est &lt; 10ms (OLTP).</p></div><div class="ginfo amber"><h5 class="gh5">Sessions et Transactions — La charge applicative</h5><p class="gp">Chaque connexion utilisateur consomme des ressources (PGA, CPU, slots). Les sessions zombies gaspillent des ressources sans produire de travail. Le débit transactionnel (TPS) reflète l'activité réelle — les transactions génèrent des Redo Logs, des verrous et consomment du CPU.</p></div></div>`,
  why: `<div class="ginfo red"><h5 class="gh5">Impact sur la disponibilité</h5><p class="gp">L'erreur ORA-04031 (Shared Pool saturé) empêche toutes les nouvelles requêtes SQL. L'erreur ORA-00018 (sessions maximum atteintes) bloque les nouvelles connexions. Ces situations paralysent immédiatement les applications métier.</p><ul class="glist"><li>• ORA-04031 : Shared Pool saturé — toutes les requêtes SQL échouent</li><li>• ORA-00018 : sessions maximum — nouveaux utilisateurs refusés</li><li>• Solution urgente : augmenter SGA_TARGET ou libérer les sessions inactives</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact sur les temps de réponse</h5><p class="gp">Un Buffer Cache Hit Ratio &lt; 80% signifie que plus de 20% des lectures vont sur disque au lieu de la mémoire — les temps de réponse sont multipliés. Un CPU &gt; 90% de manière prolongée allonge les temps de réponse et génère des timeouts applicatifs.</p></div><div class="ginfo yellow"><h5 class="gh5">Impact sur la capacité de traitement</h5><p class="gp">Des requêtes SQL non optimisées (full table scans, index manquants) consomment plus de CPU, mémoire et I/O que nécessaire. L'effet est cumulatif : chaque requête inefficace dégrade les performances pour tous les utilisateurs. L'analyse des top SQL (V$SQL) est le levier le plus efficace.</p></div>`,
  architecture: `<p class="gp">L'instance Oracle organise sa mémoire en deux grandes zones : la SGA (partagée) et la PGA (privée par session). Comprendre cette architecture est essentiel pour diagnostiquer les problèmes de performance.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌──────────────────────────────────────────────────────────┐
│                    INSTANCE ORACLE                        │
│                                                          │
│  ┌──────────────── SGA (Partagée) ──────────────────┐    │
│  │                                                   │    │
│  │  ┌─────────────┐  ┌──────────────────────────┐   │    │
│  │  │ Buffer Cache │  │ Shared Pool              │   │    │
│  │  │ (blocs de   │  │ ├─ Library Cache (SQL)    │   │    │
│  │  │  données)   │  │ ├─ Dictionary Cache       │   │    │
│  │  │             │  │ └─ Result Cache           │   │    │
│  │  └─────────────┘  └──────────────────────────┘   │    │
│  │                                                   │    │
│  │  ┌───────────────┐  ┌──────────┐  ┌──────────┐  │    │
│  │  │ Redo Log      │  │ Large    │  │ Java     │  │    │
│  │  │ Buffer        │  │ Pool     │  │ Pool     │  │    │
│  │  └───────────────┘  └──────────┘  └──────────┘  │    │
│  │                                                   │    │
│  │  SGA_TARGET ou MEMORY_TARGET (auto-dimensionné)  │    │
│  └───────────────────────────────────────────────────┘    │
│                                                          │
│  ┌──── PGA (Privée par session) ─────────────────────┐   │
│  │  Session 1  │  Session 2  │  ...  │  Session N    │   │
│  │  (tris,     │  (tris,     │       │  (tris,       │   │
│  │   hash join,│   hash join,│       │   hash join,  │   │
│  │   temp)     │   temp)     │       │   temp)       │   │
│  │  PGA_AGGREGATE_TARGET (auto-dimensionné)          │   │
│  └───────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘</pre></div></div></div><div class="sy3"><div><p class="gp strong c-blue">Buffer Cache</p><p class="gp">Stocke les blocs de données les plus récemment utilisés. Chaque lecture SQL cherche d'abord ici (cache hit) avant d'aller sur disque (cache miss). Un ratio &gt; 95% est optimal.</p></div><div><p class="gp strong c-blue">Shared Pool</p><p class="gp">Contient le Library Cache (plans SQL analysés) et le Dictionary Cache (métadonnées). Le Library Cache évite les hard parse coûteux en réutilisant les plans existants.</p></div><div><p class="gp strong c-blue">Redo Log Buffer</p><p class="gp">Enregistre toutes les modifications en mémoire avant leur écriture dans les Redo Logs sur disque. Petit tampon (quelques MB) mais essentiel pour la durabilité des transactions.</p></div><div><p class="gp strong c-blue">PGA (par session)</p><p class="gp">Chaque session serveur possède sa propre PGA pour les opérations de tri, jointures hash et stockage temporaire. Le paramètre PGA_AGGREGATE_TARGET définit la cible globale.</p></div></div>`,
  best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Utiliser MEMORY_TARGET ou SGA_TARGET</strong><p class="gp">Laissez Oracle gérer automatiquement la répartition mémoire entre les composants SGA (Buffer Cache, Shared Pool, etc.). Le dimensionnement manuel composant par composant est déconseillé sauf cas très spécifiques.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Surveiller le Buffer Cache Hit Ratio</strong><p class="gp">Un ratio supérieur à 95% est l'objectif. En dessous de 90%, les accès disque pénalisent significativement les performances. Augmentez SGA_TARGET si le ratio est insuffisant.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Dimensionner la PGA selon les sessions</strong><p class="gp">La PGA doit être dimensionnée en fonction du nombre de sessions concurrentes et de la complexité des requêtes (tris, jointures). Règle : PGA_AGGREGATE_TARGET ≈ 20-30% de la mémoire totale allouée à Oracle.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Identifier les requêtes SQL consommatrices</strong><p class="gp">Les vues v$sql et v$sqlstats permettent d'identifier les requêtes les plus coûteuses en CPU, I/O et temps d'exécution. Optimiser le top 10 des requêtes a souvent plus d'impact qu'augmenter la mémoire.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Surveiller les Wait Events</strong><p class="gp">Les Wait Events (v$session_wait) révèlent où Oracle passe son temps : CPU, I/O disque, réseau, verrous. Concentrez-vous sur les wait classes non-Idle pour identifier les vrais goulots d'étranglement.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Configurer IDLE_TIME pour les sessions zombies</strong><p class="gp">Les sessions inactives depuis longtemps (zombies) consomment de la PGA inutilement. Configurez un profil utilisateur avec IDLE_TIME pour les déconnecter automatiquement après une période d'inactivité.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Générer des rapports AWR/ADDM</strong><p class="gp">Les rapports AWR (Automatic Workload Repository) et ADDM (Automatic Database Diagnostic Monitor) sont la référence Oracle pour l'analyse de performance. Générez-les hebdomadairement pour détecter les tendances. Attention licence : leur utilisation exige le Diagnostic Pack (option payante, Enterprise Edition uniquement) ; sans cette licence, Statspack reste l'alternative gratuite incluse.</p></div></li></ul>`,
  commands: `<div><h4 class="gh4 c-purple">Mémoire (SGA/PGA)</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Configuration SGA/PGA actuelle</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SHOW PARAMETER sga_target;
SHOW PARAMETER pga_aggregate_target;
SHOW PARAMETER memory_target;

-- Détail des composants SGA
SELECT component, current_size/1024/1024 AS size_mb
FROM v$sga_dynamic_components
WHERE current_size &gt; 0
ORDER BY current_size DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Conseil de redimensionnement SGA</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT sga_size AS sga_mb,
       sga_size_factor,
       estd_db_time,
       estd_physical_reads
FROM v$sga_target_advice
ORDER BY sga_size;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Statistiques PGA</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, value/1024/1024 AS value_mb
FROM v$pgastat
WHERE name IN (
  &#x27;aggregate PGA target parameter&#x27;,
  &#x27;total PGA allocated&#x27;,
  &#x27;maximum PGA allocated&#x27;,
  &#x27;total PGA used for auto workareas&#x27;
);</pre></div></div></div></div><div><h4 class="gh4 c-blue">Sessions</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Sessions actives avec détails</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT sid, serial#, username, status, program,
       wait_class, event, seconds_in_wait,
       sql_id, last_call_et
FROM v$session
WHERE type = &#x27;USER&#x27;
  AND status = &#x27;ACTIVE&#x27;
  AND wait_class != &#x27;Idle&#x27;
ORDER BY last_call_et DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Terminer une session</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier la session à terminer
SELECT sid, serial#, username, program
FROM v$session WHERE sid = &amp;sid;

-- Terminer la session
ALTER SYSTEM KILL SESSION &#x27;&amp;sid,&amp;serial&#x27; IMMEDIATE;</pre></div></div></div></div><div><h4 class="gh4 c-green">Performance des Caches</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Buffer Cache Hit Ratio</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT ROUND(
  1 - (phys.value / (dbget.value + consist.value)),
  4) * 100 AS buffer_cache_hit_ratio
FROM v$sysstat phys, v$sysstat dbget, v$sysstat consist
WHERE phys.name = &#x27;physical reads&#x27;
  AND dbget.name = &#x27;db block gets&#x27;
  AND consist.name = &#x27;consistent gets&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Library Cache Hit Ratio</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT namespace,
       gets, gethits,
       ROUND(gethitratio * 100, 2) AS hit_ratio_pct,
       pins, pinhits, reloads
FROM v$librarycache
WHERE namespace IN (&#x27;SQL AREA&#x27;, &#x27;TABLE/PROCEDURE&#x27;, &#x27;BODY&#x27;);</pre></div></div></div></div><div><h4 class="gh4 c-orange">Diagnostic</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">DB Time vs DB CPU</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT stat_name,
       ROUND(value/1000000, 2) AS seconds
FROM v$sys_time_model
WHERE stat_name IN (
  &#x27;DB time&#x27;,
  &#x27;DB CPU&#x27;,
  &#x27;sql execute elapsed time&#x27;,
  &#x27;parse time elapsed&#x27;
)
ORDER BY value DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Top SQL par CPU</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT sql_id, cpu_sec, executions, elapsed_sec, sql_text
FROM (
  SELECT sql_id,
         ROUND(cpu_time/1000000, 2)     AS cpu_sec,
         executions,
         ROUND(elapsed_time/1000000, 2) AS elapsed_sec,
         SUBSTR(sql_text, 1, 80)        AS sql_text
  FROM   v$sql
  WHERE  cpu_time &gt; 0
  ORDER BY cpu_time DESC
)
WHERE ROWNUM &lt;= 10;</pre></div></div></div></div>`,
  strategies: `<div class="gcard teal"><h4 class="gh4">PME / Petites Bases (&lt; 100 GB)</h4><p class="gp note">10-50 utilisateurs, charge modérée, serveur dédié ou mutualisé</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• SGA_TARGET : 1 - 4 GB</li><li>• PGA_AGGREGATE_TARGET : 512 MB - 2 GB</li><li>• SESSIONS : 150 - 300</li><li>• MEMORY_TARGET : 40-50% de la RAM serveur</li><li>• Snapshots AWR : toutes les heures (défaut)</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration PME type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER SYSTEM SET memory_target = 4G SCOPE=SPFILE;
ALTER SYSTEM SET sga_target = 0 SCOPE=SPFILE;  -- Auto avec memory_target
ALTER SYSTEM SET pga_aggregate_target = 0 SCOPE=SPFILE;
-- Redémarrage nécessaire</pre></div></div></div><div class="gcard blue"><h4 class="gh4">Enterprise / Grandes Bases (&gt; 500 GB)</h4><p class="gp note">500+ utilisateurs, charge élevée, serveur dédié, SLA strict</p><p class="gp strong c-blue">Configuration recommandée :</p><ul class="glist"><li>• SGA_TARGET : 8 - 32 GB</li><li>• PGA_AGGREGATE_TARGET : 4 - 16 GB</li><li>• SESSIONS : 500 - 2000</li><li>• MEMORY_TARGET : 50-60% de la RAM serveur</li><li>• Snapshots AWR : toutes les 15-30 min + baseline</li><li>• Resource Manager : plans CPU par groupe de consommateurs</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration Enterprise type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER SYSTEM SET sga_target = 16G SCOPE=SPFILE;
ALTER SYSTEM SET pga_aggregate_target = 8G SCOPE=SPFILE;
ALTER SYSTEM SET sessions = 1000 SCOPE=SPFILE;

-- Resource Manager
BEGIN
  DBMS_RESOURCE_MANAGER.CREATE_SIMPLE_PLAN(
    simple_plan =&gt; &#x27;PRODUCTION_PLAN&#x27;,
    consumer_group1 =&gt; &#x27;OLTP_GROUP&#x27;, group1_cpu =&gt; 70,
    consumer_group2 =&gt; &#x27;BATCH_GROUP&#x27;, group2_cpu =&gt; 20
  );
END;
/</pre></div></div></div>`,
  emergency: `<div class="gcard red"><h5 class="gh5 c-red"> ORA-04031 : Shared Pool Exhaustion</h5><p class="gp">Le Shared Pool ne peut plus allouer de mémoire. Toutes les nouvelles requêtes SQL échouent immédiatement.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier la mémoire libre du Shared Pool
SELECT * FROM v$sgastat
WHERE pool = &#x27;shared pool&#x27; AND name = &#x27;free memory&#x27;;

-- Flush immédiat si nécessaire
ALTER SYSTEM FLUSH SHARED_POOL;

-- Augmenter la taille
ALTER SYSTEM SET shared_pool_size = 2G SCOPE=BOTH;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> ORA-00018 : Maximum Sessions Atteint</h5><p class="gp">Le nombre maximum de sessions est atteint. Les nouveaux utilisateurs ne peuvent plus se connecter.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les sessions zombies (inactives &gt; 1h)
SELECT sid, serial#, username,
       ROUND(last_call_et/3600,1) AS hours_idle
FROM v$session
WHERE status = &#x27;INACTIVE&#x27; AND last_call_et &gt; 3600
ORDER BY last_call_et DESC;</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> Buffer Cache Hit Ratio &lt; 80%</h5><p class="gp">Plus de 20% des lectures vont sur disque. Performances fortement dégradées.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier le ratio actuel
SELECT ROUND(1 - (phy.value / (cur.value + con.value + phy.value)), 4) * 100 AS hit_ratio
FROM v$sysstat phy, v$sysstat cur, v$sysstat con
WHERE phy.name = &#x27;physical reads&#x27;
  AND cur.name = &#x27;db block gets&#x27;
  AND con.name = &#x27;consistent gets&#x27;;

-- Consulter le conseil Oracle pour la taille optimale
SELECT size_for_estimate, estd_physical_reads
FROM v$db_cache_advice
ORDER BY estd_physical_reads;</pre></div></div></div><div class="gcard red"><h5 class="gh5 c-red"> CPU &gt; 95% de manière prolongée</h5><p class="gp">Les processus Oracle saturent le CPU. Les temps de réponse sont allongés et les timeouts se multiplient.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Top 5 requêtes SQL par consommation CPU
SELECT sql_id, cpu_sec, executions, disk_reads
FROM (
  SELECT sql_id,
         ROUND(cpu_time/1000000, 1) AS cpu_sec,
         executions,
         disk_reads
  FROM   v$sql
  ORDER BY cpu_time DESC
)
WHERE ROWNUM &lt;= 5;</pre></div></div></div><div class="mt3">oradbmon détecte automatiquement ces situations et génère des recommandations dans l'onglet Vue d'ensemble.</div>`,
  decision_tree: `<p class="gp">Utilisez cet arbre pour diagnostiquer rapidement la cause d'un problème de performance :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                 Score Performance &lt; 80% ?
                         │
            ┌─────────────┼─────────────┐
            │             │             │
       MÉMOIRE         CPU          I/O CACHE
     (SGA/PGA)                    (Hit Ratio)
            │             │             │
    Buffer Cache    CPU &gt; 80% ?   Cache &lt; 90% ?
     &lt; 95% ?              │             │
            │        ┌────┴────┐   ┌────┴────┐
       ┌────┴────┐   │        │   │        │
       OUI     NON  OUI      NON  OUI      NON
       │        │   │        │   │        │
   ↑ SGA    Vérifier Top SQL Wait ↑ Buffer  Vérifier
   TARGET   PGA     Analyse  Events Cache   requêtes
            usage   requêtes  │   Size     full scan
                    CPU       Vérifier
                              I/O disque</pre></div></div></div><div><div><p class="gp strong c-blue">Chemin Mémoire</p><p class="gp">Si le Buffer Cache Hit Ratio est bas → augmentez SGA_TARGET. Si la PGA est saturée → augmentez PGA_AGGREGATE_TARGET.</p></div><div><p class="gp strong c-orange">Chemin CPU</p><p class="gp">Si le CPU est élevé → identifiez les top SQL consommateurs. Si le CPU est normal mais DB Time élevé → analysez les Wait Events.</p></div><div><p class="gp strong c-green">Chemin I/O</p><p class="gp">Si le cache est bas → augmentez le Buffer Cache. Vérifiez aussi les requêtes faisant des full table scans sans index.</p></div></div>`,
  sql_verification: `<div data-slot="alert" role="alert"><div data-slot="alert-description">Ces requêtes SQL vous permettent de vérifier manuellement les données affichées par oradbmon. Exécutez-les dans SQL*Plus ou SQL Developer pour comparer.</div></div><div class="sql-block"><h5 class="sql-h5">1. Vérifier SGA et PGA actuelles</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- SGA totale et composants
SELECT name, ROUND(value/1024/1024, 2) AS mb
FROM v$sga;

-- PGA globale
SELECT name, ROUND(value/1024/1024, 2) AS mb
FROM v$pgastat
WHERE name IN (&#x27;aggregate PGA target parameter&#x27;, &#x27;total PGA allocated&#x27;);</pre></div></div><div class="sql-block"><h5 class="sql-h5">2. Vérifier Buffer Cache Hit Ratio</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT ROUND(
  1 - (phys.value / (dbget.value + consist.value)),
  4) * 100 AS hit_ratio_pct
FROM v$sysstat phys, v$sysstat dbget, v$sysstat consist
WHERE phys.name = &#x27;physical reads&#x27;
  AND dbget.name = &#x27;db block gets&#x27;
  AND consist.name = &#x27;consistent gets&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">3. Vérifier les sessions</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  COUNT(*) AS total,
  SUM(CASE WHEN status = &#x27;ACTIVE&#x27; AND wait_class != &#x27;Idle&#x27; THEN 1 ELSE 0 END) AS truly_active,
  SUM(CASE WHEN status = &#x27;ACTIVE&#x27; AND (wait_class = &#x27;Idle&#x27; OR wait_class IS NULL) THEN 1 ELSE 0 END) AS waiting,
  SUM(CASE WHEN status != &#x27;ACTIVE&#x27; THEN 1 ELSE 0 END) AS inactive
FROM v$session
WHERE type = &#x27;USER&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">4. Vérifier TPS et DB Time</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Transactions par seconde
SELECT ROUND(value, 2) AS tps
FROM v$sysmetric
WHERE metric_name = &#x27;User Transaction Per Sec&#x27;
  AND group_id = 2;

-- DB Time total
SELECT stat_name, ROUND(value/1000000, 2) AS seconds
FROM v$sys_time_model
WHERE stat_name IN (&#x27;DB time&#x27;, &#x27;DB CPU&#x27;);</pre></div></div><div class="sql-block"><h5 class="sql-h5">5. Vérifier métriques CPU</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT metric_name,
       ROUND(value, 2) AS value,
       metric_unit
FROM v$sysmetric
WHERE metric_name IN (
  &#x27;Host CPU Utilization (%)&#x27;,
  &#x27;Database CPU Time Ratio&#x27;,
  &#x27;Database Wait Time Ratio&#x27;
)
AND group_id = 2;</pre></div></div>`,
  checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir les performances Oracle en bonne santé. Suivez-la régulièrement pour anticiper les problèmes.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le score de performance global dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Contrôler le nombre de sessions actives et en attente</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier le Buffer Cache Hit Ratio (objectif &gt; 95%)</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Contrôler l'utilisation CPU (seuil d'alerte &gt; 80%)</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Vérifier le débit transactionnel (TPS) est dans la normale</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser les tendances SGA/PGA (croissance, pics)</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Identifier et terminer les sessions zombies (inactives &gt; 24h)</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Examiner les top SQL consommateurs en CPU et I/O</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Analyser les Wait Events non-Idle les plus fréquents</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Vérifier que les snapshots AWR sont bien collectés (si Diagnostic Pack)</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Contrôler les patterns I/O (lectures physiques vs logiques)</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Générer et analyser un rapport AWR complet (période de pointe — nécessite le Diagnostic Pack)</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Évaluer si la SGA/PGA nécessite un redimensionnement</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Réviser les profils utilisateur (IDLE_TIME, CPU_PER_SESSION)</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Analyser la croissance du nombre de sessions sur le mois</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Évaluer la capacité CPU restante pour les mois à venir</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Planifier les évolutions (ajout mémoire, CPU, optimisation SQL)</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Optimiser les requêtes SQL identifiées comme problématiques</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Créez une baseline AWR pendant une période de fonctionnement normal pour comparer lors des incidents (nécessite le Diagnostic Pack).</li><li>Utilisez DBMS_ADVISOR pour obtenir des recommandations automatiques de tuning SQL.</li><li>Configurez des alertes serveur sur v$sysmetric pour être notifié en cas de dégradation.</li><li>Documentez chaque changement de paramètre mémoire avec la date et la raison.</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>oradbmon automatise la majorité de ces vérifications. Le score de performance, les alertes de sessions et les recommandations sont calculés à chaque consultation.</p></div></div></div></div>`,
  faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Qu'est-ce que le score de performance oradbmon ?</p><p class="gp">Le score de performance est calculé à partir de plusieurs métriques : Buffer Cache Hit Ratio (30%), utilisation CPU (20%), PGA (20%), sessions (15%) et Library Cache (15%). Un score ≥ 80% est considéré comme sain.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Pourquoi mon Buffer Cache Hit Ratio est inférieur à 95% ?</p><p class="gp">Causes possibles : SGA trop petite, requêtes faisant des full table scan (index manquant), tables très volumineuses sans partitionnement, ou base récemment redémarrée (cache froid). Consultez v$db_cache_advice pour la taille optimale.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Que signifient les sessions "en attente" ?</p><p class="gp">Une session "en attente" a le statut ACTIVE dans Oracle mais sa Wait Class est "Idle". Cela signifie qu'elle est connectée et prête mais attend une commande du client (application). C'est un comportement normal pour les connexions persistantes.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Pourquoi la carte CPU affiche-t-elle les ratios DB CPU/Wait plutôt que le CPU du serveur ?</p><p class="gp">Certaines bases ne fournissent pas de mesure exploitable du CPU serveur : la métrique « Host CPU Utilization » de V$SYSMETRIC est absente ou à zéro (selon la plateforme du serveur et la configuration Oracle). oradbmon affiche alors les ratios DB CPU Time / DB Wait Time, disponibles et fiables sur toutes les versions supportées. L'endroit où s'exécute oradbmon n'a aucune incidence : cette métrique est lue à distance comme toutes les autres.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Qu'est-ce qu'un hard parse et pourquoi c'est problématique ?</p><p class="gp">Un hard parse est l'analyse complète d'une requête SQL : vérification syntaxique, résolution des objets, génération du plan d'exécution. C'est coûteux en CPU et en Shared Pool. Cause #1 : requêtes avec des valeurs littérales au lieu de bind variables.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment augmenter la SGA ?</p><p class="gp">Utilisez ALTER SYSTEM SET sga_target = XG SCOPE=BOTH; pour un changement dynamique. Si MEMORY_TARGET est défini, augmentez-le plutôt. Vérifiez d'abord la RAM disponible sur le serveur pour ne pas provoquer du swapping.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Que faire si le score baisse soudainement ?</p><p class="gp">Vérifiez en priorité : 1) Y a-t-il une requête SQL lourde en cours ? (v$sql), 2) Le nombre de sessions a-t-il explosé ?, 3) Un batch ou une maintenance tourne-t-il ?, 4) Le serveur a-t-il un problème matériel (disque lent, RAM saturée) ?</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Pourquoi les métriques sont "cumulées depuis le démarrage" ?</p><p class="gp">Les vues v$sysstat et v$sys_time_model sont des compteurs cumulés depuis le démarrage de l'instance. Pour des métriques instantanées, Oracle fournit v$sysmetric (dernières 60 secondes). oradbmon utilise les deux selon le contexte.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Quelle différence entre DB Time et DB CPU ?</p><p class="gp">DB Time = temps total passé à traiter les requêtes utilisateurs (CPU + attentes). DB CPU = temps CPU pur consommé par Oracle. Si DB Time &gt;&gt; DB CPU, les sessions passent plus de temps à attendre (I/O, verrous, réseau) qu'à travailler.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment libérer les sessions inactives ?</p><p class="gp">Méthode manuelle : ALTER SYSTEM KILL SESSION 'sid,serial#' IMMEDIATE; Méthode automatique : créez un profil avec IDLE_TIME (en minutes) : ALTER PROFILE DEFAULT LIMIT IDLE_TIME 60; Les sessions inactives seront déconnectées automatiquement.</p></div></div></div>`,
}

/**
 * Section HTML keyed by guide domain (SupervisionHelpGuide's `domain` prop).
 *
 * - `performance` is the verbatim port of UI_maquette/02_supervision_view5.htm above.
 * - `capacity` (UI_maquette/03_supervision_view5.htm) ported with
 *   tools/convert_aide_maquette.py (12 sections, 36 SQL blocks).
 *
 * A domain missing from this map falls back to the performance guide in the component.
 */
export const HELP_META: Record<string, Array<{ id: string; title: string; level: string }>> = {
  processes: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce qu\'un Processus Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi les Processus sont Critiques', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture des Processus Oracle', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques de Gestion', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Dimensionnement', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Diagnostic Processus', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  logging: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que la Journalisation Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi la Journalisation est Critique', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture Détaillée', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Dimensionnement', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Diagnostic', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  waits: [
    { id: 'glossary', title: 'Glossaire rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce qu\'un Événement d\'Attente ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi les Attentes sont Critiques', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture des Événements d\'Attente', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Bonnes Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies d\'Optimisation', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  locks: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce qu\'un Verrou Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi les Verrous sont Critiques', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture Détaillée', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies par Profil', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Diagnostic', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  jobs: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce qu\'un Job Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi les Jobs sont Critiques', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture du Scheduler Oracle', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques de Gestion', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies d\'Ordonnancement', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Diagnostic Jobs', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  files: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que les Fichiers Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi c\'est Critique', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture des Fichiers Oracle', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies par Profil', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  backups: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que les Sauvegardes Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi c\'est Critique', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture RMAN', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes RMAN Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Sauvegarde', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision ARCHIVELOG', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données SQL', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  oracle_alerts: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce qu\'une Alerte Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi Surveiller les Alertes', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture Alert.log', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Surveillance', level: 'Intermédiaire' },
    { id: 'urgencies', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision', level: 'Intermédiaire' },
    { id: 'verify', title: 'Vérifier les Données', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  security: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que la Sécurité Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi la Sécurité est Critique', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture de Sécurité Oracle', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques de Sécurité', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies par Profil d\'Entreprise', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Incident Sécurité', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance Sécurité', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  licences: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que les Licences Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi les Licences sont Critiques', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture Détaillée', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies par Profil', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Diagnostic', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  recommendations: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que le domaine Recommandations ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi ce domaine est critique', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture de l\'orchestrateur', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Bonnes pratiques d\'utilisation', level: 'Intermédiaire' },
    { id: 'investigate', title: 'Investiguer un constat', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de priorisation', level: 'Intermédiaire' },
    { id: 'incident', title: 'Gérer un incident critique', level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de décision', level: 'Intermédiaire' },
    { id: 'coverage', title: 'Comprendre la coverage', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],
  objects: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: 'Qu\'est-ce que les Objets Oracle ?', level: 'Débutant' },
    { id: 'why', title: 'Pourquoi les Objets sont Critiques', level: 'Débutant' },
    { id: 'types', title: 'Les Types d\'Objets Oracle', level: 'Débutant' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Dimensionnement', level: 'Intermédiaire' },
    { id: 'emergency', title: 'Scénarios d\'Urgence', level: 'Expert' },
    { id: 'health', title: 'Santé des Objets', level: 'Intermédiaire' },
    { id: 'verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' },
  ],

}

export const HELP_GUIDE_HTML: { [K in HelpGuideDomain]?: Record<string, string> } = {
  performance: HELP_SECTION_HTML,
  capacity: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">Tablespace</p><p class="gterm-d">Unité logique de stockage Oracle regroupant un ou plusieurs fichiers de données (datafiles). C'est le conteneur qui organise vos tables, index et autres objets. Permet de gérer l'espace indépendamment par zone (extension, sauvegarde, déplacement).</p></div><div class="gterm-card"><p class="gterm-t">Autoextend (Extension Automatique)</p><p class="gterm-d">Fonctionnalité qui permet à un datafile de grandir automatiquement quand il manque d'espace. Oracle augmente la taille progressivement jusqu'à une limite MAXSIZE. Évite les blocages critiques ORA-01653. Recommandé pour la production.</p></div><div class="gterm-card"><p class="gterm-t">MAXSIZE (Taille Maximale)</p><p class="gterm-d">Taille maximale qu'un datafile peut atteindre avec autoextend. Cette limite protège le disque contre une saturation complète. Une fois MAXSIZE atteint, toute insertion génère l'erreur ORA-01653 et bloque l'application.</p></div><div class="gterm-card"><p class="gterm-t">SYSTEM (Tablespace Système)</p><p class="gterm-d">Tablespace le plus critique d'Oracle, contenant le dictionnaire de données (métadonnées sur tous les objets). Si SYSTEM sature, la base devient totalement inutilisable. Ne stockez JAMAIS de données applicatives dedans (×3 dans le score).</p></div><div class="gterm-card"><p class="gterm-t">SYSAUX (Tablespace Auxiliaire)</p><p class="gterm-d">Tablespace système créé pour décharger SYSTEM. Contient les composants Oracle comme AWR (statistiques), SQL Tuning, Oracle Scheduler. Sa saturation dégrade fortement les performances et bloque certaines fonctionnalités (×3 dans le score).</p></div><div class="gterm-card"><p class="gterm-t">UNDO (Tablespace de Rollback)</p><p class="gterm-d">Gère les données pour annuler une transaction (ROLLBACK), garantir la cohérence des lectures simultanées et activer Flashback. Un UNDO saturé génère l'erreur ORA-30036 et bloque toutes les nouvelles transactions (×1.5 dans le score).</p></div><div class="gterm-card"><p class="gterm-t">TEMP (Tablespace Temporaire)</p><p class="gterm-d">Utilisé pour les opérations temporaires : tris (ORDER BY), jointures (hash joins), création d'index volumineux. Son contenu est libéré après chaque opération. Une utilisation à 100% est normale pendant les pics d'activité (×0.5 dans le score).</p></div><div class="gterm-card"><p class="gterm-t">USERS (Tablespace Utilisateurs)</p><p class="gterm-d">Tablespace par défaut pour les données utilisateurs dans Oracle. Contient les tables, index et objets des schémas applicatifs. Recommandé pour les petites bases ou le développement. En production, créez des tablespaces dédiés par application pour une meilleure gestion.</p></div><div class="gterm-card"><p class="gterm-t">Datafile (Fichier de Données)</p><p class="gterm-d">Fichier physique sur le disque du serveur contenant les données d'un tablespace. Un tablespace peut avoir plusieurs datafiles. Peut être configuré en autoextensible (AUTOEXTEND ON) avec une limite MAXSIZE.</p></div><div class="gterm-card"><p class="gterm-t">ORA-01653 : unable to extend table</p><p class="gterm-d">Erreur CRITIQUE : le tablespace est plein ou le datafile a atteint sa limite MAXSIZE. Conséquence immédiate : blocage des insertions/modifications. Solution urgente : étendre le datafile, augmenter MAXSIZE ou ajouter un nouveau datafile.</p></div><div class="gterm-card"><p class="gterm-t">Pénalité (Score)</p><p class="gterm-d">Points déduits du score selon : (% utilisation - seuil) × Criticité × Taille (GB). Plus un tablespace est rempli, plus la pénalité est forte. Bonus intelligent : si autoextend est activé avec de l'espace disponible, la pénalité est réduite de 50-85%.</p></div><div class="gterm-card"><p class="gterm-t">Criticité (Facteur de Pondération)</p><p class="gterm-d">Facteur multiplicateur selon l'importance : SYSTEM/SYSAUX (×3) = vitaux pour Oracle, UNDO (×1.5) = gestion transactionnelle, données utilisateur (×1) = métier, TEMP (×0.5) = temporaire. Priorise la surveillance des tablespaces les plus critiques.</p></div></div>`,
    what: `<p class="gp">La gestion de l'espace Oracle consiste à surveiller et optimiser l'utilisation des tablespaces et datafiles</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Tablespaces Système — Le cœur d'Oracle</h5><p class="gp">SYSTEM contient le dictionnaire de données (métadonnées critiques de toutes les tables, vues, index). SYSAUX héberge les composants auxiliaires (AWR, audit, Enterprise Manager). Ces tablespaces sont gérés par Oracle — leur saturation bloque l'instance entière.</p></div><div class="ginfo green"><h5 class="gh5">Tablespaces Transactionnels — UNDO et TEMP</h5><p class="gp">UNDO stocke les anciennes versions des données pour le rollback et la lecture cohérente (MVCC). TEMP est utilisé pour les opérations de tri et les jointures volumineuses. Leur dimensionnement dépend directement de la charge applicative et du nombre de sessions concurrentes.</p></div><div class="ginfo amber"><h5 class="gh5">Tablespaces Données — USERS et DATA</h5><p class="gp">USERS est le tablespace par défaut pour les données utilisateurs. Les tablespaces DATA/INDEX contiennent les données métier applicatives (tables, LOBs, index). Leur croissance est prévisible — activez AUTOEXTEND avec un MAXSIZE adapté pour éviter les interruptions de service.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Impact sur la disponibilité</h5><p class="gp">Un tablespace saturé provoque immédiatement l'erreur ORA-01653 — toutes les opérations INSERT/UPDATE échouent. Si SYSTEM est plein, la base Oracle est complètement figée : impossible de créer des objets, connexions refusées, intervention DBA urgente obligatoire.</p><ul class="glist"><li>• ORA-01653 : tablespace DATA/USERS saturé — applications métier bloquées</li><li>• SYSTEM plein : base inutilisable, connexions impossibles</li><li>• UNDO saturé (ORA-30036) : transactions échouent, ROLLBACK impossible</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact sur les performances</h5><p class="gp">Un tablespace TEMP saturé bloque les requêtes complexes (ORA-01652) — tris, jointures hash et GROUP BY échouent. Les tablespaces fragmentés dégradent les performances I/O de 30-50%. Le coût d'une panne de production liée à l'espace est estimé entre 5 000 et 50 000 €/heure selon le secteur.</p></div><div class="ginfo yellow"><h5 class="gh5">Risque de saturation rapide</h5><p class="gp">Sans AUTOEXTEND activé et sans surveillance proactive, une saturation peut survenir en quelques minutes sur une base fortement chargée. Un batch d'import ou un pic de transactions peut remplir un tablespace sans avertissement si les seuils d'alerte (70%, 85%) ne sont pas configurés dans oradbmon.</p></div>`,
    architecture: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌───────────────────────────────────────────────────────────────────┐
│                      INSTANCE ORACLE                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ SGA (mémoire)│  │ Processus BG │  │ Processus    │           │
│  │ Shared Pool  │  │ PMON, SMON   │  │ utilisateurs │           │
│  │ Buffer Cache │  │ DBWn, LGWR   │  │ (sessions)   │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└───────────────────────────────────────────────────────────────────┘
                              │
                              │ Lit/Écrit dans
                              ▼
┌───────────────────────────────────────────────────────────────────┐
│                    BASE DE DONNÉES ORACLE                         │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│  │   Datafiles     │  │   Redo Logs     │  │  Control Files  │  │
│  │ (données tables)│  │  (transactions) │  │  (métadonnées)  │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘  │
└───────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  TABLESPACE  │    │  TABLESPACE  │    │  TABLESPACE  │
│    SYSTEM    │    │     DATA     │    │     TEMP     │
│  (critique)  │    │  (métier)    │    │ (temporaire) │
├──────────────┤    ├──────────────┤    ├──────────────┤
│ Size: 25 GB  │    │ Size: 200 GB │    │ Size: 30 GB  │
│ Used: 20 GB  │    │ Used: 150 GB │    │ Used: 18 GB  │
│ Free: 5 GB   │    │ Free: 50 GB  │    │ Free: 12 GB  │
│ AUTOEXTEND:✅│    │ AUTOEXTEND:✅│    │ AUTOEXTEND:✅│
└──────────────┘    └──────────────┘    └──────────────┘</pre></div></div></div><div class="mt4"><h4 class="gh4">Explication du Schéma</h4><ul class="glist"><li>Instance Oracle : Processus + mémoire (SGA) - Couche logicielle</li><li>Base de Données : Ensemble de fichiers physiques sur disque</li><li>Tablespace : Conteneur logique regroupant des datafiles</li><li>Datafile : Fichier physique (.dbf) stockant les données réelles</li><li>AUTOEXTEND : Si activé, le datafile grandit automatiquement quand plein</li><li>MAXSIZE : Taille maximale que le datafile peut atteindre (protection)</li></ul></div><div class="mt4"><h4 class="gh4">Exemple AUTOEXTEND en Action</h4><div class="sy2"><p class="gp strong">Tablespace DATA avec 1 datafile de 100 GB</p><ol class="sy1"><li>État initial : file1.dbf = 100 GB, utilisé à 99%</li><li>Application insère 2 GB de données → Déclencherait ORA-01653</li><li>Oracle détecte saturation → AUTOEXTEND se déclenche automatiquement</li><li>file1.dbf passe à 101 GB (extension de 1 GB selon NEXT)</li><li>Insertion réussie, aucune interruption applicative</li><li>Limite : Ne pourra PAS dépasser 150 GB (MAXSIZE protège le disque)</li></ol></div></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Activer AUTOEXTEND sur Tablespaces Critiques</strong><p class="gp">Activez AUTOEXTEND sur SYSTEM, SYSAUX, UNDO et tous les tablespaces métier de production. Sans AUTOEXTEND, un tablespace plein provoque immédiatement ORA-01653 et bloque toutes les transactions. Configurez NEXT = 500M-1G et MAXSIZE = 80% de l'espace disque disponible.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Surveiller Quotidiennement l'Espace</strong><p class="gp">oradbmon évalue chaque tablespace selon sa criticité réelle (usage, marge restante en Go, autoextend, capacité d'extension) plutôt que sur un simple pourcentage : un tablespace à 95 % avec une marge extensible reste sous surveillance, un tablespace à 86 % qui ne peut plus grandir est critique, et le moteur d'alertes se déclenche dans ce cas. Surveillez en priorité les tablespaces en croissance rapide. Pour vérifier vous-même côté Oracle : DBA_TABLESPACE_USAGE_METRICS.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Séparer DATA et INDEX sur Disques Différents</strong><p class="gp">Créez des tablespaces dédiés DATA_TBS (tables) et INDEX_TBS (index) sur des volumes physiques distincts. La séparation réduit la contention I/O : les lectures d'index et les lectures/écritures de données ne se disputent plus le même disque.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Protéger SYSTEM et SYSAUX</strong><p class="gp">Ne stockez JAMAIS de données applicatives dans SYSTEM ou SYSAUX — ces tablespaces sont réservés au dictionnaire Oracle et aux composants système. Assignez un DEFAULT TABLESPACE explicite à chaque utilisateur pour éviter les insertions accidentelles dans SYSTEM.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Dimensionner Correctement les Tablespaces</strong><p class="gp">Formule de dimensionnement UNDO : UNDO_RETENTION × taux_transactions_par_seconde × taille_bloc. En pratique : 2-5 GB pour une petite base, 10-20 GB pour une base moyenne, 50+ GB pour une base transactionnelle lourde. Surveillez V$UNDOSTAT pour ajuster selon l'historique réel.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">TEMP sur Stockage Rapide</strong><p class="gp">Placez le tablespace TEMP sur des disques SSD ou NVMe avec des IOPS élevés. TEMP est sollicité par les tris (ORDER BY), les jointures hash et les opérations GROUP BY volumineuses. Un stockage lent sur TEMP dégrade directement les temps de réponse des requêtes complexes.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Ajuster UNDO_RETENTION selon Besoin Flashback</strong><p class="gp">Le paramètre UNDO_RETENTION (défaut 900 secondes = 15 min) doit couvrir la durée de votre plus longue requête métier. Pour les bases avec des rapports longs ou ETL, augmentez à 1800-3600 secondes. Activez RETENTION GUARANTEE si les ORA-01555 sont fréquents.</p></div></li></ul>`,
    commands: `<div class="sy6"><div><h4 class="gh4 c-purple">Configuration</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Créer un tablespace</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>CREATE TABLESPACE data_tbs
  DATAFILE &#x27;/u02/oradata/data01.dbf&#x27; SIZE 10G
  AUTOEXTEND ON NEXT 500M MAXSIZE 50G;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Ajouter un datafile</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER TABLESPACE data_tbs
  ADD DATAFILE &#x27;/u02/oradata/data02.dbf&#x27;
  SIZE 5G AUTOEXTEND ON NEXT 500M MAXSIZE 30G;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Activer AUTOEXTEND</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER DATABASE DATAFILE &#x27;/u02/oradata/data01.dbf&#x27;
  AUTOEXTEND ON NEXT 500M MAXSIZE 50G;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Modifier MAXSIZE</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER DATABASE DATAFILE &#x27;/u02/oradata/data01.dbf&#x27;
  AUTOEXTEND ON NEXT 1G MAXSIZE 100G;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Créer tablespace TEMP</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>CREATE TEMPORARY TABLESPACE temp_tbs
  TEMPFILE &#x27;/u03/oradata/temp01.dbf&#x27; SIZE 5G
  AUTOEXTEND ON NEXT 500M MAXSIZE 20G;</pre></div></div></div></div></div><div><h4 class="gh4 c-blue">Surveillance</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Usage des tablespaces</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT tablespace_name,
       ROUND(used_percent, 2) AS pct_used,
       ROUND(tablespace_size/1024/1024, 2) AS size_mb,
       ROUND(used_space/1024/1024, 2) AS used_mb
FROM dba_tablespace_usage_metrics
ORDER BY used_percent DESC;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Détails des datafiles</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT file_name, tablespace_name,
       ROUND(bytes/1024/1024/1024, 2) AS size_gb,
       AUTOEXTENSIBLE AS autoext,
       ROUND(MAXBYTES/1024/1024/1024, 2) AS maxsize_gb
FROM dba_data_files
ORDER BY tablespace_name;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Espace libre</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT tablespace_name,
       ROUND(SUM(bytes)/1024/1024, 2) AS free_mb
FROM dba_free_space
GROUP BY tablespace_name
ORDER BY free_mb;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Usage TEMP</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT tablespace_name,
       ROUND(tablespace_size/1024/1024, 2) AS size_mb,
       ROUND(allocated_space/1024/1024, 2) AS alloc_mb,
       ROUND(free_space/1024/1024, 2) AS free_mb
FROM dba_temp_free_space;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Fragmentation</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT tablespace_name, COUNT(*) AS fragments,
       ROUND(SUM(bytes)/1024/1024, 2) AS total_free_mb,
       ROUND(MAX(bytes)/1024/1024, 2) AS largest_mb
FROM dba_free_space
GROUP BY tablespace_name
HAVING COUNT(*) &gt; 5
ORDER BY fragments DESC;</pre></div></div></div></div></div><div><h4 class="gh4 c-green">Extension et Redimensionnement</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Agrandir un datafile</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER DATABASE DATAFILE &#x27;/u02/oradata/data01.dbf&#x27;
  RESIZE 20G;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Réduire un datafile</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;espace utilisé d&#x27;abord
SELECT file_name, ROUND(bytes/1024/1024) size_mb
FROM dba_data_files WHERE file_name = &#x27;/u02/data01.dbf&#x27;;

-- Puis réduire (doit être &gt; espace utilisé)
ALTER DATABASE DATAFILE &#x27;/u02/data01.dbf&#x27; RESIZE 15G;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Forcer AUTOEXTEND sur tous</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>BEGIN
  FOR df IN (SELECT file_name FROM dba_data_files
             WHERE autoextensible = &#x27;NO&#x27;) LOOP
    EXECUTE IMMEDIATE &#x27;ALTER DATABASE DATAFILE &#x27;&#x27;&#x27; ||
      df.file_name || &#x27;&#x27;&#x27; AUTOEXTEND ON NEXT 500M MAXSIZE 50G&#x27;;
  END LOOP;
END;
/</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Extension d'urgence</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- URGENCE : tablespace plein (ORA-01653)
-- 1. Identifier le datafile
SELECT file_name, bytes/1024/1024 AS mb
FROM dba_data_files WHERE tablespace_name = &#x27;DATA_TBS&#x27;;

-- 2. Extension immédiate +2GB
ALTER DATABASE DATAFILE &#x27;/u02/data01.dbf&#x27;
  RESIZE (SELECT bytes + 2147483648 FROM dba_data_files
          WHERE file_name = &#x27;/u02/data01.dbf&#x27;);</pre></div></div></div></div></div><div><h4 class="gh4 c-orange">Maintenance</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Défragmenter tablespace</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER TABLESPACE data_tbs COALESCE;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Récupérer espace table</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Active le row movement si nécessaire
ALTER TABLE schema.ma_table ENABLE ROW MOVEMENT;

-- Récupère l&#x27;espace et abaisse le HWM
ALTER TABLE schema.ma_table SHRINK SPACE CASCADE;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Déplacer une table</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Déplace la table vers un autre tablespace
ALTER TABLE schema.ma_table MOVE TABLESPACE nouveau_tbs;

-- IMPORTANT: Reconstruire les index après
ALTER INDEX schema.idx_table REBUILD;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Supprimer un datafile vide</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier que le datafile est vide
SELECT file_name, bytes FROM dba_data_files
WHERE tablespace_name = &#x27;DATA_TBS&#x27;;

-- Supprimer (seulement si vide !)
ALTER TABLESPACE data_tbs
  DROP DATAFILE &#x27;/u02/oradata/data02.dbf&#x27;;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Vérifier corruption</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérification avec RMAN
RMAN&gt; BACKUP VALIDATE CHECK LOGICAL
       TABLESPACE data_tbs;

-- Voir les blocs corrompus
SELECT * FROM v$database_block_corruption;</pre></div></div></div></div></div></div>`,
    strategies: `<div class="sy6"><div><h4 class="gh4 c-teal">PME / Petites Bases (&lt; 100 GB)</h4><p class="gp note">10-50 utilisateurs, croissance modérée</p><p class="gp strong c-gray">Configuration recommandée :</p><ul class="glist"><li>AUTOEXTEND activé sur tous tablespaces critiques</li><li>MAXSIZE = 2-3× taille actuelle</li><li>NEXT = 100-500 MB (extension modérée)</li><li>Surveillance hebdomadaire suffisante</li><li>TEMP = 10-15% de DATA</li></ul><div class="sql-block"><h5 class="sql-h5">Exemple de configuration :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Tablespace DATA (30 GB actuel, MAXSIZE 100 GB)
CREATE TABLESPACE data_tbs
  DATAFILE &#x27;/u02/data01.dbf&#x27; SIZE 30G
  AUTOEXTEND ON NEXT 500M MAXSIZE 100G;

-- TEMP (5 GB, MAXSIZE 20 GB)
CREATE TEMPORARY TABLESPACE temp_tbs
  TEMPFILE &#x27;/u03/temp01.dbf&#x27; SIZE 5G
  AUTOEXTEND ON NEXT 500M MAXSIZE 20G;</pre></div></div></div><div><h4 class="gh4 c-blue">Entreprise / Grandes Bases (&gt; 500 GB)</h4><p class="gp note">500+ utilisateurs, haute disponibilité critique</p><p class="gp strong c-gray">Configuration avancée :</p><ul class="glist"><li>Multiples datafiles par tablespace (répartition charge)</li><li>AUTOEXTEND avec NEXT = 1-2 GB</li><li>MAXSIZE = 1.5× taille actuelle (espace disque généreux)</li><li>Surveillance quotidienne automatisée (alertes)</li><li>Séparation DATA / INDEX sur volumes distincts</li><li>TEMP sur SSD, 20-30% de DATA</li></ul><div class="sql-block"><h5 class="sql-h5">Exemple de configuration :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Tablespace DATA réparti (4× 250 GB)
CREATE TABLESPACE data_tbs
  DATAFILE
    &#x27;/u02/data01.dbf&#x27; SIZE 250G AUTOEXTEND ON NEXT 2G MAXSIZE 400G,
    &#x27;/u03/data02.dbf&#x27; SIZE 250G AUTOEXTEND ON NEXT 2G MAXSIZE 400G,
    &#x27;/u04/data03.dbf&#x27; SIZE 250G AUTOEXTEND ON NEXT 2G MAXSIZE 400G,
    &#x27;/u05/data04.dbf&#x27; SIZE 250G AUTOEXTEND ON NEXT 2G MAXSIZE 400G;

-- TEMP sur SSD (200 GB, MAXSIZE 500 GB)
CREATE TEMPORARY TABLESPACE temp_tbs
  TEMPFILE &#x27;/ssd01/temp01.dbf&#x27; SIZE 200G
  AUTOEXTEND ON NEXT 5G MAXSIZE 500G;</pre></div></div></div><div><h4 class="gh4 c-purple">Calculer MAXSIZE Optimal</h4><p class="gp">Formule recommandée pour définir un MAXSIZE sécurisé</p><div class="mb3"><p class="gp strong c-gray">MAXSIZE = Taille_Actuelle × Croissance_Annuelle × 1.5 (marge sécurité)</p></div><div class="sql-block"><h5 class="sql-h5">Exemple de calcul :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>Tablespace DATA actuel : 50 GB
Croissance annuelle estimée : +30% (15 GB)
MAXSIZE recommandé = 50 × 1.3 × 1.5 = 97.5 GB → arrondi à 100 GB

Vérification espace disque :
- Espace disque total volume : 500 GB
- MAXSIZE 100 GB = 20% du disque → Sécurisé</pre></div></div><p class="gp strong c-gray">Conseils MAXSIZE :</p><ul class="glist"><li>MAXSIZE UNLIMITED déconseillé (risque saturation disque)</li><li>MAXSIZE ≤ 80% espace disque disponible (marge OS)</li><li>Réévaluer MAXSIZE tous les 6-12 mois</li></ul></div></div>`,
    emergency: `<div class="sy6"><div><h4 class="gh4 c-red">ORA-01653 : Tablespace Saturé</h4><div role="alert" class="mb3"><div><div>Symptôme : INSERT/UPDATE échoue avec ORA-01653</div><div class="mt1"><p class="gp">Application bloquée, transactions impossibles</p></div></div></div><p class="gp strong c-gray">Actions immédiates (dans l'ordre) :</p><ul class="glist"><li>Identifier tablespace saturé (voir message erreur)</li><li>Vérifier AUTOEXTEND désactivé ou MAXSIZE atteint</li><li>Appliquer solution rapide ci-dessous</li></ul><div class="sql-block"><h5 class="sql-h5">Solution rapide (2 minutes) :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 1. Identifier datafile saturé
SELECT file_name, tablespace_name, bytes/1024/1024 AS size_mb
FROM dba_data_files
WHERE tablespace_name = &#x27;&amp;tablespace_name&#x27;;

-- 2. Extension immédiate (+2 GB)
ALTER DATABASE DATAFILE &#x27;&amp;datafile_path&#x27;
  RESIZE (bytes + 2147483648);  -- +2 GB

-- 3. Activer AUTOEXTEND pour éviter récidive
ALTER DATABASE DATAFILE &#x27;&amp;datafile_path&#x27;
  AUTOEXTEND ON NEXT 500M MAXSIZE 50G;</pre></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Prévention future :</p><p>Activez AUTOEXTEND sur tous tablespaces critiques + Surveillance oradbmon quotidienne</p></div></div></div><div><h4 class="gh4">SYSTEM Saturé : Base Bloquée</h4><p class="gp note">Symptôme : Impossible de créer objets, connexions refusées</p><div class="sql-block"><h5 class="sql-h5">Procédure d'urgence (SYSDBA requis) :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 1. Connexion SYSDBA
sqlplus / as sysdba

-- 2. Vérifier saturation SYSTEM
SELECT tablespace_name, ROUND(used_percent, 2) AS pct
FROM dba_tablespace_usage_metrics
WHERE tablespace_name = &#x27;SYSTEM&#x27;;

-- 3. Extension d&#x27;urgence SYSTEM (+5 GB minimum)
ALTER DATABASE DATAFILE &#x27;&amp;system_datafile&#x27;
  AUTOEXTEND ON NEXT 1G MAXSIZE UNLIMITED;

-- 4. Ajouter datafile si nécessaire
ALTER TABLESPACE SYSTEM
  ADD DATAFILE &#x27;/u01/oradata/system02.dbf&#x27;
  SIZE 5G AUTOEXTEND ON NEXT 1G MAXSIZE 50G;</pre></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description">SYSTEM saturé = urgence absolue. Redémarrage instance peut être nécessaire après extension.</div></div></div><div><h4 class="gh4 c-orange">TEMP Saturé : Requêtes Lentes</h4><p class="gp note">Symptôme : ORA-01652, tris/jointures échouent</p><div class="sql-block"><h5 class="sql-h5">Diagnostic et résolution :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 1. Identifier sessions consommant TEMP
SELECT s.username, s.sid, s.serial#,
       ROUND(t.blocks * 8192 / 1024 / 1024, 2) AS temp_mb,
       s.sql_id
FROM v$tempseg_usage t
JOIN v$session s ON t.session_addr = s.saddr
ORDER BY t.blocks DESC;

-- 2. Tuer session abusive si nécessaire
ALTER SYSTEM KILL SESSION &#x27;&amp;sid,&amp;serial&#x27; IMMEDIATE;

-- 3. Agrandir TEMP immédiatement
ALTER DATABASE TEMPFILE &#x27;&amp;temp_file&#x27; RESIZE 20G;

-- 4. Activer AUTOEXTEND
ALTER DATABASE TEMPFILE &#x27;&amp;temp_file&#x27;
  AUTOEXTEND ON NEXT 1G MAXSIZE 50G;</pre></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description">TEMP saturé souvent causé par requêtes mal optimisées. Analysez SQL_ID après résolution.</div></div></div><div><h4 class="gh4 c-yellow">MAXSIZE Atteint : AUTOEXTEND Bloqué</h4><p class="gp note">Symptôme : ORA-01653 malgré AUTOEXTEND activé</p><p class="gp strong c-gray">Solutions (par priorité) :</p><ul class="glist"><li>Augmenter MAXSIZE du datafile existant</li><li>Ajouter nouveau datafile au tablespace</li><li>Purger données obsolètes (temporaire)</li></ul><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Solution 1 : Augmenter MAXSIZE (+50%)
ALTER DATABASE DATAFILE &#x27;/u02/data01.dbf&#x27;
  AUTOEXTEND ON NEXT 1G MAXSIZE 75G;

-- Solution 2 : Ajouter datafile (meilleure répartition)
ALTER TABLESPACE data_tbs
  ADD DATAFILE &#x27;/u02/data02.dbf&#x27;
  SIZE 10G AUTOEXTEND ON NEXT 1G MAXSIZE 50G;

-- Solution 3 : Identifier les plus grosses tables
SELECT owner, table_name,
       ROUND(bytes / 1024 / 1024, 2) AS size_mb
FROM dba_segments
WHERE segment_type = &#x27;TABLE&#x27;
  AND tablespace_name = &#x27;&amp;tablespace_name&#x27;
ORDER BY bytes DESC
FETCH FIRST 10 ROWS ONLY;</pre></div></div></div></div>`,
    decision_tree: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                      Nouveau Tablespace
                              │
              ┌───────────────┴───────────────┐
              │                               │
        Type PERMANENT                  Type TEMPORARY
        (DATA, SYSTEM)                      (TEMP)
              │                               │
              ▼                               ▼
    ┌─────────────────┐            AUTOEXTEND OBLIGATOIRE
    │ Environnement ? │            ├─ NEXT = 500M-1G
    └─────────────────┘            ├─ MAXSIZE = 50-80% disque
              │                    └─ Surveillance quotidienne
      ┌───────┴───────┐
      ▼               ▼
  PRODUCTION    DEV/TEST
      │               │
      ▼               ▼
AUTOEXTEND ✅   AUTOEXTEND ⚠️ Optionnel
│               │
├─ NEXT:        ├─ NEXT: 100M-500M
│  500M-1G      ├─ MAXSIZE: 2× taille
│               └─ Surveillance hebdo OK
├─ MAXSIZE:
│  1.5-2× taille (80% max disque)
│
├─ Surveillance:
│  Alertes 70% + 85%
│
└─ Criticité tablespace:
   ├─ SYSTEM/SYSAUX → MAXSIZE généreux
   ├─ UNDO → 2× actuel (pic transactions)
   └─ DATA → basé croissance 12 mois

╔═══════════════════════════════════════════╗
║  RÈGLE D&#x27;OR : TOUJOURS AUTOEXTEND        ║
║  EN PRODUCTION                            ║
╚═══════════════════════════════════════════╝</pre></div></div></div><div class="mt4 sy4"><div><div>✓</div><div><p class="gp strong c-green">OUI, activer AUTOEXTEND si :</p><ul class="glist"><li>Tablespace de PRODUCTION (criticité haute)</li><li>Croissance imprévisible ou rapide</li><li>SYSTEM, SYSAUX, UNDO (OBLIGATOIRE)</li><li>Tablespace applicatif critique</li><li>Espace disque disponible suffisant (&gt; 50%)</li></ul></div></div><div><div>!</div><div><p class="gp strong c-orange">AUTOEXTEND optionnel si :</p><ul class="glist"><li>Environnement DEV/TEST (impact faible)</li><li>Croissance prévisible et lente</li><li>Surveillance manuelle quotidienne en place</li><li>Disque dédié (pas de risque saturation OS)</li></ul></div></div><div><div>✗</div><div><p class="gp strong c-red">NON, AUTOEXTEND déconseillé si :</p><ul class="glist"><li>Tablespace READ ONLY (données figées)</li><li>Archive historique (taille fixe connue)</li><li>Espace disque limité (&lt; 20% disponible)</li><li>Besoin contrôle strict de la croissance</li></ul></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Recommandation oradbmon :</p><p>Activez AUTOEXTEND sur TOUS les tablespaces de production avec un MAXSIZE défini (jamais UNLIMITED). La surveillance de la criticité réelle (marge restante, capacité d'extension) fait le reste : c'est elle qui déclenche les alertes.</p></div></div></div>`,
    sql_verification: `<div class="sy6"><div><h4 class="gh4 c-blue">Usage des Tablespaces</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">1. Vue d'ensemble des tablespaces</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  ROUND(USED_PERCENT, 2) AS &quot;% Utilisé&quot;,
  ROUND(TABLESPACE_SIZE/1024/1024, 2) AS &quot;Taille (MB)&quot;,
  ROUND(USED_SPACE/1024/1024, 2) AS &quot;Utilisé (MB)&quot;
FROM DBA_TABLESPACE_USAGE_METRICS
ORDER BY USED_PERCENT DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">2. Espace libre par tablespace</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  COUNT(*) AS &quot;Fragments&quot;,
  ROUND(SUM(BYTES)/1024/1024, 2) AS &quot;Libre (MB)&quot;,
  ROUND(MAX(BYTES)/1024/1024, 2) AS &quot;Plus gros bloc (MB)&quot;
FROM DBA_FREE_SPACE
GROUP BY TABLESPACE_NAME
ORDER BY SUM(BYTES) DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">3. Tablespaces critiques (SYSTEM/SYSAUX)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  ROUND(USED_PERCENT, 2) AS &quot;% Utilisé&quot;,
  CASE
    WHEN USED_PERCENT &gt; 90 THEN &#x27;CRITIQUE&#x27;
    WHEN USED_PERCENT &gt; 80 THEN &#x27;ATTENTION&#x27;
    WHEN USED_PERCENT &gt; 70 THEN &#x27;SURVEILLER&#x27;
    ELSE &#x27;OK&#x27;
  END AS &quot;Statut&quot;
FROM DBA_TABLESPACE_USAGE_METRICS
WHERE TABLESPACE_NAME IN (&#x27;SYSTEM&#x27;, &#x27;SYSAUX&#x27;, &#x27;UNDO&#x27;)
ORDER BY USED_PERCENT DESC;</pre></div></div></div></div><div><h4 class="gh4 c-cyan">Configuration des Datafiles</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">1. Datafiles avec AUTOEXTEND</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  FILE_NAME AS &quot;Fichier&quot;,
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  ROUND(BYTES/1024/1024/1024, 2) AS &quot;Taille (GB)&quot;,
  AUTOEXTENSIBLE AS &quot;AutoExtend&quot;,
  ROUND(MAXBYTES/1024/1024/1024, 2) AS &quot;MaxSize (GB)&quot;,
  ROUND(INCREMENT_BY * 8192/1024/1024, 2) AS &quot;Increment (MB)&quot;
FROM DBA_DATA_FILES
ORDER BY TABLESPACE_NAME, FILE_NAME;</pre></div></div><div class="sql-block"><h5 class="sql-h5">2. Datafiles SANS AUTOEXTEND (risque)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  FILE_NAME AS &quot;Fichier&quot;,
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  ROUND(BYTES/1024/1024/1024, 2) AS &quot;Taille (GB)&quot;,
  &#x27;AUTOEXTEND OFF&#x27; AS &quot;Risque&quot;
FROM DBA_DATA_FILES
WHERE AUTOEXTENSIBLE = &#x27;NO&#x27;
ORDER BY BYTES DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">3. Datafiles proches du MAXSIZE</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  FILE_NAME AS &quot;Fichier&quot;,
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  ROUND(BYTES/1024/1024/1024, 2) AS &quot;Actuel (GB)&quot;,
  ROUND(MAXBYTES/1024/1024/1024, 2) AS &quot;Max (GB)&quot;,
  ROUND(BYTES/MAXBYTES * 100, 2) AS &quot;% du Max&quot;
FROM DBA_DATA_FILES
WHERE AUTOEXTENSIBLE = &#x27;YES&#x27;
  AND MAXBYTES &gt; 0
  AND BYTES/MAXBYTES &gt; 0.8
ORDER BY BYTES/MAXBYTES DESC;</pre></div></div></div></div><div><h4 class="gh4 c-teal">Tablespace Temporaire (TEMP)</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">1. Usage actuel du TEMP</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  TABLESPACE_NAME AS &quot;Tablespace&quot;,
  ROUND(TABLESPACE_SIZE/1024/1024, 2) AS &quot;Taille (MB)&quot;,
  ROUND(ALLOCATED_SPACE/1024/1024, 2) AS &quot;Alloué (MB)&quot;,
  ROUND(FREE_SPACE/1024/1024, 2) AS &quot;Libre (MB)&quot;,
  ROUND((ALLOCATED_SPACE/TABLESPACE_SIZE) * 100, 2) AS &quot;% Utilisé&quot;
FROM DBA_TEMP_FREE_SPACE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">2. Sessions utilisant TEMP</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  s.SID,
  s.SERIAL#,
  s.USERNAME,
  ROUND(u.BLOCKS * 8192/1024/1024, 2) AS &quot;Temp MB&quot;,
  s.SQL_ID,
  s.STATUS
FROM V$SORT_USAGE u
JOIN V$SESSION s ON u.SESSION_ADDR = s.SADDR
ORDER BY u.BLOCKS DESC
FETCH FIRST 10 ROWS ONLY;</pre></div></div></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Conseil de vérification :</p><p>Comparez les résultats de ces requêtes avec les données affichées dans oradbmon. Les valeurs doivent correspondre. En cas d'écart, actualisez la vue avec le bouton de rafraîchissement.</p></div></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir vos tablespaces en bonne santé. Suivez ces vérifications régulièrement pour éviter les incidents de production.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le Score de Capacité oradbmon (objectif : &gt; 80%)</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Identifier les tablespaces &gt; 85% d'utilisation (zone rouge)</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier qu'aucune alerte ORA-01653/01654 n'est présente</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Contrôler l'espace TEMP (pic d'activité possible)</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Valider que SYSTEM et SYSAUX sont &lt; 70%</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser la tendance de croissance des tablespaces</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Vérifier la configuration AUTOEXTEND sur tous les datafiles</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Identifier les datafiles proches de leur MAXSIZE (&gt; 80%)</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Contrôler l'espace disque disponible sur les volumes Oracle</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Revoir les tablespaces en zone orange (70-85%)</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Vérifier les tablespaces UNDO (transactions longues)</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Noter l'utilisation actuelle pour suivi manuel de croissance</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Réévaluer les MAXSIZE selon la croissance réelle</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Identifier les objets les plus volumineux (tables, index)</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Planifier les extensions de stockage si nécessaire</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Vérifier l'historique des alertes espace du mois</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Documenter les changements de configuration effectués</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Purger les données obsolètes si politique de rétention</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Activez la surveillance automatique de cette base dans oradbmon : une alerte est levée dès qu'un tablespace devient réellement critique (marge insuffisante ou extension impossible)</li><li>Documentez chaque intervention dans un journal de maintenance</li><li>Prévoyez toujours 20% de marge sur les volumes de stockage</li><li>Testez vos procédures d'extension en environnement de recette</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>La plupart de ces vérifications sont automatisées ! Le Score de Capacité agrège toutes ces métriques et vous alerte proactivement en cas de problème.</p></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Comment savoir si un tablespace va bientôt saturer ?</p><p class="gp">Surveillez le pourcentage d'utilisation dans oradbmon. Au-delà de 85%, c'est une zone d'alerte. Vérifiez aussi si AUTOEXTEND est activé et si MAXSIZE n'est pas proche d'être atteint. La requête DBA_TABLESPACE_USAGE_METRICS donne ces informations en temps réel.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre AUTOEXTEND et MAXSIZE ?</p><p class="gp">AUTOEXTEND permet au datafile de grandir automatiquement quand il manque d'espace. MAXSIZE définit la limite maximale que le datafile peut atteindre. Exemple : AUTOEXTEND ON NEXT 500M MAXSIZE 50G signifie que le fichier grandira par tranches de 500 MB jusqu'à un maximum de 50 GB.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Pourquoi SYSTEM et SYSAUX sont-ils plus critiques ?</p><p class="gp">SYSTEM contient le dictionnaire de données Oracle (toutes les métadonnées). SYSAUX contient les composants auxiliaires (AWR, SQL Tuning). Si l'un des deux est plein, Oracle ne peut plus fonctionner : impossible de créer des objets, connexions refusées. C'est pourquoi le score les pénalise ×3.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Que faire en urgence quand j'ai l'erreur ORA-01653 ?</p><p class="gp">1) Identifiez le tablespace concerné dans le message d'erreur. 2) Vérifiez si AUTOEXTEND est désactivé ou si MAXSIZE est atteint. 3) Exécutez : ALTER DATABASE DATAFILE '/chemin/fichier.dbf' RESIZE +2G; pour extension immédiate. 4) Activez AUTOEXTEND pour éviter la récidive.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">AUTOEXTEND UNLIMITED est-il recommandé ?</p><p class="gp">Non, c'est risqué ! Sans limite, un datafile peut saturer tout le disque, bloquant l'OS et toutes les bases. Recommandation : MAXSIZE = 80% de l'espace disque disponible. Exemple : sur un disque de 500 GB, MAXSIZE 400G maximum par tablespace.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment le score de santé est-il calculé ?</p><p class="gp">Le score démarre à 100 et applique des pénalités basées sur : (% utilisation - seuil) × Criticité × Taille. Criticités : SYSTEM/SYSAUX (×3), UNDO (×1.5), données (×1), TEMP (×0.5). Bonus AUTOEXTEND : la pénalité est réduite de 50-85% si de l'espace reste disponible.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Pourquoi TEMP à 100% n'est pas forcément critique ?</p><p class="gp">TEMP est utilisé pour les opérations temporaires (tris, jointures). Son contenu est automatiquement libéré après chaque opération. Une utilisation à 100% pendant un pic est normale. C'est pourquoi le score applique un facteur ×0.5 seulement. Surveillez plutôt les erreurs ORA-01652.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Comment optimiser l'espace d'un tablespace fragmenté ?</p><p class="gp">1) ALTER TABLESPACE nom COALESCE; fusionne les espaces libres adjacents. 2) Pour les tables avec beaucoup de DELETE : ALTER TABLE nom SHRINK SPACE CASCADE; récupère l'espace. 3) MOVE TABLESPACE déplace les données vers un nouveau tablespace propre. 4) Reconstruisez les index après.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Quelle taille donner à UNDO ?</p><p class="gp">Formule : UNDO_SIZE = UNDO_RETENTION × taux_transactions_par_seconde × taille_bloc. En pratique : 2-5 GB pour une petite base, 10-20 GB pour une base moyenne, 50+ GB pour une base transactionnelle lourde. Surveillez V$UNDOSTAT pour ajuster selon l'historique réel.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment migrer un tablespace vers un autre disque ?</p><p class="gp">1) ALTER TABLESPACE nom OFFLINE; (si possible). 2) Copiez le datafile vers le nouveau disque avec l'OS. 3) ALTER TABLESPACE nom RENAME DATAFILE '/ancien/chemin.dbf' TO '/nouveau/chemin.dbf'; 4) ALTER TABLESPACE nom ONLINE; Pour une migration à chaud, utilisez plutôt ASM ou RMAN.</p></div></div></div>`,
  },
  processes: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">PMON (Process Monitor)</p><p class="gterm-d">Processus essentiel qui surveille les autres processus Oracle. Nettoie les processus échoués, libère les verrous et les ressources mémoire, et enregistre l'instance dans le listener réseau.</p></div><div class="gterm-card"><p class="gterm-t">SMON (System Monitor)</p><p class="gterm-d">Processus de maintenance système. Effectue la récupération d'instance au démarrage, nettoie les segments temporaires inutilisés et fusionne l'espace libre contigu dans les tablespaces.</p></div><div class="gterm-card"><p class="gterm-t">LGWR (Log Writer)</p><p class="gterm-d">Écrit les entrées du Redo Log Buffer vers les fichiers Redo Log sur disque. Activé lors d'un COMMIT, quand le buffer est 1/3 plein, ou toutes les 3 secondes. Garantit la durabilité des transactions (D de ACID).</p></div><div class="gterm-card"><p class="gterm-t">DBW0 (Database Writer)</p><p class="gterm-d">Écrit les blocs modifiés (dirty blocks) du Buffer Cache vers les fichiers de données (datafiles) sur disque. S'active lors des checkpoints, quand le cache a besoin d'espace libre, ou toutes les 3 secondes. Plusieurs processus DBWn peuvent être configurés (DB_WRITER_PROCESSES) pour les systèmes avec beaucoup d'I/O.</p></div><div class="gterm-card"><p class="gterm-t">CKPT (Checkpoint)</p><p class="gterm-d">Coordonne les points de contrôle (checkpoints) en signalant à DBW0 d'écrire les blocs modifiés. Met à jour les en-têtes des fichiers de données et de contrôle avec le SCN du checkpoint.</p></div><div class="gterm-card"><p class="gterm-t">ARCn (Archiver)</p><p class="gterm-d">Copie les fichiers Redo Log remplis vers la destination d'archivage. Actif uniquement en mode ARCHIVELOG. Plusieurs processus ARC peuvent travailler en parallèle (ARC0, ARC1, ARC2...).</p></div><div class="gterm-card"><p class="gterm-t">MMON (Manageability Monitor)</p><p class="gterm-d">Collecte les statistiques de performance et crée les snapshots AWR (Automatic Workload Repository) toutes les 60 minutes par défaut. Génère les alertes serveur quand les seuils sont dépassés. Visible dans V$PROCESS (pname='MMON'). Nécessite le Diagnostics Pack pour AWR complet.</p></div><div class="gterm-card"><p class="gterm-t">RECO (Recoverer)</p><p class="gterm-d">Résout les transactions distribuées en doute (2-phase commit). Contacte les bases distantes pour finaliser ou annuler les transactions interrompues. Souvent en attente si pas de bases liées.</p></div><div class="gterm-card"><p class="gterm-t">PGA (Program Global Area)</p><p class="gterm-d">Zone mémoire privée allouée à chaque processus serveur Oracle. Contient les données de session, les zones de tri (sort area) et les hash joins. Dimensionnée par PGA_AGGREGATE_TARGET. Usage consultable via V$PROCESS (pga_alloc_mem) et V$PGA_TARGET_ADVICE pour le dimensionnement optimal.</p></div><div class="gterm-card"><p class="gterm-t">Paramètre PROCESSES</p><p class="gterm-d">Paramètre Oracle définissant le nombre maximum de processus système pouvant se connecter simultanément. Inclut les processus background et utilisateur. Erreur ORA-00020 si la limite est atteinte.</p></div><div class="gterm-card"><p class="gterm-t">Processus Background</p><p class="gterm-d">Processus Oracle démarrés automatiquement avec l'instance (PMON, SMON, LGWR, DBW0, CKPT, MMON, etc.). Ils gèrent les opérations système essentielles. Leur nombre varie selon la configuration. Listés dans V$PROCESS avec pname renseigné. L'absence d'un processus essentiel signale un problème critique.</p></div><div class="gterm-card"><p class="gterm-t">Session Utilisateur</p><p class="gterm-d">Processus serveur créé pour chaque connexion utilisateur. Exécute les requêtes SQL, consomme de la PGA et occupe un slot dans le paramètre SESSIONS. Peut être en mode dédié ou partagé.</p></div></div>`,
    what: `<p class="gp">Les processus Oracle sont les composants fondamentaux qui font fonctionner votre base de données. Chaque instance Oracle est constituée d'une zone mémoire (SGA) et d'un ensemble de processus background qui collaborent pour gérer les données.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Analogie : Processus Background — Les organes vitaux</h5><p class="gp">Démarrés automatiquement avec l'instance Oracle, comme le cœur et les poumons du corps humain. Ils gèrent les opérations vitales : écriture sur disque (DBW0), journalisation (LGWR), maintenance (SMON), surveillance (PMON). Leur absence signifie un dysfonctionnement grave — la base ne peut pas fonctionner sans eux.</p></div><div class="ginfo green"><h5 class="gh5">Analogie : Processus Serveur — Les employés au guichet</h5><p class="gp">Créés à la demande pour chaque connexion utilisateur, comme un employé qui ouvre un guichet pour servir un client. Ils exécutent les requêtes SQL, gèrent les curseurs et consomment de la mémoire PGA. En mode dédié, chaque session a son propre processus serveur — quand il n'y a plus de guichets (ORA-00020), les nouveaux clients sont refusés.</p></div><div class="ginfo amber"><h5 class="gh5">Analogie : Processus Optionnels — Les services spécialisés</h5><p class="gp">Activés selon la configuration, comme des services spécialisés dans une entreprise. ARCn (archivage des REDO), Jnnn (jobs planifiés DBMS_SCHEDULER), MMON (monitoring AWR), RECO (transactions distribuées), CJQ0 (coordinateur de jobs). Leur présence dépend des fonctionnalités activées dans l'instance.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Impact sur la disponibilité</h5><p class="gp">Les processus background (PMON, SMON, LGWR, DBW0) sont les organes vitaux de l'instance. L'absence de PMON signifie que la base n'est pas démarrée. L'erreur ORA-00020 (limite PROCESSES atteinte) empêche toute nouvelle connexion.</p><ul class="glist"><li>• PMON absent : instance Oracle arrêtée, aucune connexion possible</li><li>• ORA-00020 : paramètre PROCESSES saturé, applications refusées</li><li>• SMON absent : pas de récupération possible en cas de crash</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact sur les transactions</h5><p class="gp">Si LGWR ne peut pas écrire assez vite (disque saturé, I/O lent), tous les COMMIT sont retardés. Le wait event "log file sync" élevé indique un ralentissement du journal. Les transactions s'accumulent en attente, dégradant progressivement les temps de réponse de toutes les applications.</p></div><div class="ginfo yellow"><h5 class="gh5">Impact sur les performances (PGA)</h5><p class="gp">Si la somme des PGA de tous les processus dépasse la mémoire physique disponible, le système d'exploitation active le swap. Conséquence : performances catastrophiques (temps de réponse x10-100). Solution : limiter PGA_AGGREGATE_TARGET et surveiller l'utilisation PGA dans oradbmon.</p></div>`,
    architecture: `<p class="gp">L'instance Oracle est composée de processus background qui collaborent autour de la SGA (mémoire partagée). Chaque processus a un rôle précis et interagit avec des structures spécifiques.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌──────────────────────────────────────────────────────────┐
│                    INSTANCE ORACLE                        │
│                                                          │
│  ┌──────────── Processus Background ──────────────────┐  │
│  │                                                     │  │
│  │  PMON ──── Surveillance &amp; nettoyage processus       │  │
│  │  SMON ──── Récupération instance &amp; maintenance      │  │
│  │  LGWR ──── Redo Log Buffer ──→ Redo Log Files       │  │
│  │  DBW0 ──── Buffer Cache ──→ Data Files              │  │
│  │  CKPT ──── Coordination checkpoints                 │  │
│  │  MMON ──── Collecte statistiques AWR                │  │
│  │  ARCn ──── Redo Logs ──→ Archive Logs (si ARCHLOG)  │  │
│  │  RECO ──── Transactions distribuées                 │  │
│  │                                                     │  │
│  └─────────────────────────────────────────────────────┘  │
│                           │                               │
│                    ┌──────┴──────┐                        │
│                    │    SGA      │                        │
│                    │  (mémoire   │                        │
│                    │  partagée)  │                        │
│                    └──────┬──────┘                        │
│                           │                               │
│  ┌──────────── Processus Serveur (par session) ───────┐  │
│  │  Session 1 (PGA)  │  Session 2 (PGA)  │  ...       │  │
│  │  ↕ SQL Parse       │  ↕ SQL Execute    │            │  │
│  │  ↕ Sort/Hash Join  │  ↕ Sort/Hash Join │            │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                          │
│  Paramètre PROCESSES = limite max processus              │
│  Paramètre SESSIONS ≈ 1.5 × PROCESSES + 22              │
└──────────────────────────────────────────────────────────┘</pre></div></div></div><div class="sy3"><div><p class="gp strong c-blue">Cycle de vie d'un processus</p><p class="gp">Les processus background démarrent avec l'instance (STARTUP) et s'arrêtent avec elle (SHUTDOWN). Les processus serveur sont créés à chaque connexion utilisateur et détruits à la déconnexion. PMON nettoie les processus orphelins.</p></div><div><p class="gp strong c-blue">Mémoire par processus</p><p class="gp">Chaque processus possède sa propre PGA (Program Global Area) pour les données de session. Les processus background accèdent également à la SGA partagée. La somme des PGA est contrôlée par PGA_AGGREGATE_TARGET.</p></div><div><p class="gp strong c-blue">Mode Dédié vs Partagé</p><p class="gp">En mode dédié (défaut), chaque session a un processus serveur exclusif. En mode partagé (Shared Server), plusieurs sessions partagent un pool de processus dispatchers, réduisant la consommation mémoire.</p></div><div><p class="gp strong c-blue">Coordination des processus</p><p class="gp">Les processus communiquent via la SGA et des mécanismes de signalisation (posts/waits). Par exemple, un COMMIT utilisateur signale LGWR d'écrire les redo logs, puis attend la confirmation (log file sync).</p></div></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Surveiller les 5 processus essentiels</strong><p class="gp">PMON, SMON, LGWR, DBW0 et CKPT doivent toujours être actifs. Leur absence signifie un dysfonctionnement majeur de l'instance. Vérifiez-les en priorité lors de chaque contrôle quotidien.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Dimensionner PROCESSES correctement</strong><p class="gp">Le paramètre PROCESSES doit être dimensionné selon la charge attendue : nombre d'utilisateurs concurrents + processus background (~30-50). Une valeur trop basse provoque des ORA-00020. Règle : PROCESSES = sessions_max × 1.1 + 50.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Contrôler la consommation PGA</strong><p class="gp">Surveillez la PGA totale vs PGA_AGGREGATE_TARGET. Un dépassement fréquent indique des requêtes gourmandes (gros tris, hash joins massifs). Identifiez les sessions consommatrices via V$PROCESS et V$SESSION.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Gérer les sessions inactives</strong><p class="gp">Les sessions inactives depuis longtemps (zombies) consomment des slots PROCESSES et de la PGA inutilement. Configurez un profil utilisateur avec IDLE_TIME pour les déconnecter automatiquement après une période d'inactivité.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Vérifier les processus d'archivage</strong><p class="gp">En mode ARCHIVELOG (recommandé en production), vérifiez que les processus ARCn sont actifs et que la destination d'archivage n'est pas pleine. Un ARCn bloqué peut provoquer un blocage complet de la base (ORA-00257).</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Surveiller les jobs planifiés</strong><p class="gp">Les processus Jnnn exécutent les jobs DBMS_SCHEDULER. Un nombre élevé de processus J peut indiquer des jobs en parallèle excessifs ou des jobs bloqués. Vérifiez DBA_SCHEDULER_RUNNING_JOBS régulièrement.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Documenter et alerter</strong><p class="gp">Documentez le nombre normal de processus pour votre instance (baseline). Configurez des alertes si le nombre dépasse 80% de PROCESSES ou si un processus essentiel disparaît. Cette baseline facilite le diagnostic en cas d'incident.</p></div></li></ul>`,
    commands: `<div><h4 class="gh4 c-purple">Processus Background</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Lister tous les processus background</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT pname AS process_name,
       pid,
       sosid AS os_pid,
       pga_used_mem/1024/1024 AS pga_used_mb,
       pga_alloc_mem/1024/1024 AS pga_alloc_mb
FROM v$process
WHERE pname IS NOT NULL
ORDER BY pga_alloc_mem DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier les 5 processus essentiels</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT pname, pid, sosid AS os_pid
FROM v$process
WHERE pname IN (&#x27;PMON&#x27;, &#x27;SMON&#x27;, &#x27;LGWR&#x27;, &#x27;DBW0&#x27;, &#x27;CKPT&#x27;)
ORDER BY pname;</pre></div></div></div></div><div><h4 class="gh4 c-blue">Sessions et Processus Utilisateur</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Sessions actives avec détails processus</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT s.sid, s.serial#, s.username,
       s.status, s.program,
       p.pname, p.sosid AS os_pid,
       ROUND(p.pga_used_mem/1024/1024, 2) AS pga_used_mb,
       s.wait_class, s.event
FROM v$session s
JOIN v$process p ON s.paddr = p.addr
WHERE s.type = &#x27;USER&#x27;
ORDER BY p.pga_used_mem DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Identifier les sessions zombies</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT s.sid, s.serial#, s.username,
       s.program, s.machine,
       ROUND(s.last_call_et/3600, 1) AS hours_idle,
       ROUND(p.pga_used_mem/1024/1024, 2) AS pga_mb
FROM v$session s
JOIN v$process p ON s.paddr = p.addr
WHERE s.status = &#x27;INACTIVE&#x27;
  AND s.last_call_et &gt; 3600
ORDER BY s.last_call_et DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Terminer une session</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier la session à terminer
SELECT sid, serial#, username, program
FROM v$session WHERE sid = &amp;sid;

-- Terminer la session (rollback automatique)
ALTER SYSTEM KILL SESSION &#x27;&amp;sid,&amp;serial&#x27; IMMEDIATE;</pre></div></div></div></div><div><h4 class="gh4 c-green">Mémoire PGA</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Statistiques PGA globales</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, ROUND(value/1024/1024, 2) AS value_mb
FROM v$pgastat
WHERE name IN (
  &#x27;aggregate PGA target parameter&#x27;,
  &#x27;total PGA allocated&#x27;,
  &#x27;maximum PGA allocated&#x27;,
  &#x27;total PGA used for auto workareas&#x27;,
  &#x27;over allocation count&#x27;
);</pre></div></div><div class="sql-block"><h5 class="sql-h5">Top processus par consommation PGA</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT p.pname, s.username, s.program,
       ROUND(p.pga_used_mem/1024/1024, 2) AS pga_used_mb,
       ROUND(p.pga_alloc_mem/1024/1024, 2) AS pga_alloc_mb
FROM v$process p
LEFT JOIN v$session s ON s.paddr = p.addr
ORDER BY p.pga_alloc_mem DESC
FETCH FIRST 10 ROWS ONLY;</pre></div></div></div></div><div><h4 class="gh4 c-orange">Configuration</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Paramètres de processus</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SHOW PARAMETER processes;
SHOW PARAMETER sessions;
SHOW PARAMETER pga_aggregate_target;

-- Utilisation actuelle vs maximum
SELECT resource_name, current_utilization, max_utilization,
       initial_allocation, limit_value
FROM v$resource_limit
WHERE resource_name IN (&#x27;processes&#x27;, &#x27;sessions&#x27;);</pre></div></div></div></div>`,
    strategies: `<div class="gcard teal"><h4 class="gh4">PME / Petites Bases (&lt; 100 GB)</h4><p class="gp note">10-50 utilisateurs, charge modérée, serveur dédié ou mutualisé</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• PROCESSES : 150 - 300</li><li>• SESSIONS : 250 - 500</li><li>• PGA_AGGREGATE_TARGET : 512 MB - 2 GB</li><li>• IDLE_TIME : 60 minutes (profil utilisateur)</li><li>• JOB_QUEUE_PROCESSES : 4 - 10</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration PME type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER SYSTEM SET processes = 200 SCOPE=SPFILE;
ALTER SYSTEM SET pga_aggregate_target = 1G SCOPE=SPFILE;
ALTER SYSTEM SET job_queue_processes = 6 SCOPE=BOTH;
-- Profil anti-zombies
ALTER PROFILE DEFAULT LIMIT IDLE_TIME 60;
-- Redémarrage nécessaire pour PROCESSES</pre></div></div></div><div class="gcard blue"><h4 class="gh4">Enterprise / Grandes Bases (&gt; 500 GB)</h4><p class="gp note">500+ utilisateurs, charge élevée, serveur dédié, SLA strict</p><p class="gp strong c-blue">Configuration recommandée :</p><ul class="glist"><li>• PROCESSES : 500 - 2000</li><li>• SESSIONS : 800 - 3000</li><li>• PGA_AGGREGATE_TARGET : 4 - 16 GB</li><li>• IDLE_TIME : 30-120 minutes selon le profil</li><li>• Envisager le Shared Server pour &gt; 1000 sessions</li><li>• Resource Manager pour limiter les processus par groupe</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration Enterprise type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER SYSTEM SET processes = 1000 SCOPE=SPFILE;
ALTER SYSTEM SET sessions = 1524 SCOPE=SPFILE;
ALTER SYSTEM SET pga_aggregate_target = 8G SCOPE=SPFILE;
ALTER SYSTEM SET job_queue_processes = 20 SCOPE=BOTH;
-- Profils différenciés
CREATE PROFILE APP_PROFILE LIMIT IDLE_TIME 30;
CREATE PROFILE BATCH_PROFILE LIMIT IDLE_TIME 120;
-- Redémarrage nécessaire</pre></div></div></div>`,
    emergency: `<div class="gcard red"><h5 class="gh5 c-red"> ORA-00020 : Maximum Processes Exceeded</h5><p class="gp">Le paramètre PROCESSES est saturé. Aucune nouvelle connexion ne peut être établie. Les applications échouent avec "Maximum number of processes exceeded".</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;utilisation actuelle vs limite
SELECT current_utilization, max_utilization, limit_value
FROM v$resource_limit
WHERE resource_name = &#x27;processes&#x27;;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les sessions zombies (inactives &gt; 1h)
SELECT sid, serial#, username,
       ROUND(last_call_et/3600,1) AS hours_idle
FROM v$session
WHERE status = &#x27;INACTIVE&#x27; AND last_call_et &gt; 3600
ORDER BY last_call_et DESC;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> PMON/SMON absent : Instance instable</h5><p class="gp">L'absence de processus essentiels signifie que l'instance est arrêtée ou en cours de crash. Consultez l'alert.log pour identifier la cause.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;état de l&#x27;instance
SELECT instance_name, status, database_status
FROM v$instance;

-- Si partiellement démarrée, redémarrer
SHUTDOWN ABORT;
STARTUP;</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> PGA excessive : Swap système activé</h5><p class="gp">La PGA totale dépasse la mémoire physique disponible. Le swap est activé, les performances sont catastrophiques.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Top 10 processus par consommation PGA
SELECT p.pname, s.username,
       ROUND(p.pga_alloc_mem/1024/1024) AS pga_mb
FROM v$process p
LEFT JOIN v$session s ON s.paddr = p.addr
ORDER BY p.pga_alloc_mem DESC
FETCH FIRST 10 ROWS ONLY;</pre></div></div></div><div class="gcard red"><h5 class="gh5 c-red"> ORA-00257 : Archiver bloqué</h5><p class="gp">Les processus ARCn ne peuvent plus archiver. La base se fige si tous les REDO sont pleins et non archivés.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;espace d&#x27;archivage et les processus ARCn
SELECT * FROM v$recovery_file_dest;

SELECT pname, pid FROM v$process
WHERE pname LIKE &#x27;ARC%&#x27;;

-- Forcer l&#x27;archivage
ALTER SYSTEM ARCHIVE LOG ALL;</pre></div></div></div><div class="mt3">oradbmon détecte automatiquement l'absence de processus essentiels et les situations de saturation dans l'onglet Vue d'ensemble.</div>`,
    decision_tree: `<p class="gp">Utilisez cet arbre pour diagnostiquer rapidement la cause d'un problème lié aux processus Oracle :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>               Score Processus &lt; 80% ?
                       │
          ┌─────────────┼─────────────┐
          │             │             │
   PROCESSUS       MÉMOIRE PGA    SLOTS
   ESSENTIELS                    PROCESSES
          │             │             │
   Un process     PGA &gt; Target?  Usage &gt; 80% ?
   manquant ?           │             │
          │        ┌────┴────┐   ┌────┴────┐
     ┌────┴────┐   │        │   │        │
     │        │   OUI      NON  OUI      NON
     OUI     NON   │        │   │        │
     │        │   Sessions  OK  Tuer     Vérifier
  Vérifier  Vérifier zombies?    zombies  les jobs
  alert.log  ARCn    │           ↑ PROCS  Jnnn
  STARTUP   actifs  Oui→Kill    SPFILE
                    IDLE_TIME</pre></div></div></div><div><div><p class="gp strong c-blue">Chemin Processus</p><p class="gp">Si un processus essentiel manque (PMON, SMON, LGWR, DBW0, CKPT) → consultez l'alert.log. Si l'instance est arrêtée → STARTUP.</p></div><div><p class="gp strong c-orange">Chemin Mémoire</p><p class="gp">Si la PGA dépasse la cible → identifiez les sessions gourmandes et terminez les zombies. Ajustez PGA_AGGREGATE_TARGET si nécessaire.</p></div><div><p class="gp strong c-green">Chemin Slots</p><p class="gp">Si l'utilisation des slots PROCESSES dépasse 80% → terminez les sessions inactives et augmentez PROCESSES dans le SPFILE.</p></div></div>`,
    sql_verification: `<div data-slot="alert" role="alert"><div data-slot="alert-description">Ces requêtes SQL vous permettent de vérifier manuellement les données affichées par oradbmon. Exécutez-les dans SQL*Plus ou SQL Developer pour comparer.</div></div><div class="sql-block"><h5 class="sql-h5">1. Processus background actifs</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT pname, pid, sosid AS os_pid,
       ROUND(pga_used_mem/1024/1024, 2) AS pga_used_mb,
       ROUND(pga_alloc_mem/1024/1024, 2) AS pga_alloc_mb
FROM v$process
WHERE pname IS NOT NULL
ORDER BY pname;</pre></div></div><div class="sql-block"><h5 class="sql-h5">2. Utilisation des slots PROCESSES</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT resource_name,
       current_utilization AS current_used,
       max_utilization AS peak_used,
       limit_value AS max_allowed
FROM v$resource_limit
WHERE resource_name IN (&#x27;processes&#x27;, &#x27;sessions&#x27;);</pre></div></div><div class="sql-block"><h5 class="sql-h5">3. PGA totale et cible</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, ROUND(value/1024/1024, 2) AS mb
FROM v$pgastat
WHERE name IN (
  &#x27;aggregate PGA target parameter&#x27;,
  &#x27;total PGA allocated&#x27;,
  &#x27;maximum PGA allocated&#x27;
);</pre></div></div><div class="sql-block"><h5 class="sql-h5">4. Sessions utilisateur actives</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(*) AS total_sessions,
  SUM(CASE WHEN status = &#x27;ACTIVE&#x27; THEN 1 ELSE 0 END) AS active,
  SUM(CASE WHEN status = &#x27;INACTIVE&#x27; THEN 1 ELSE 0 END) AS inactive,
  SUM(CASE WHEN type = &#x27;BACKGROUND&#x27; THEN 1 ELSE 0 END) AS background
FROM v$session;</pre></div></div><div class="sql-block"><h5 class="sql-h5">5. État de l'archiver</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT log_mode FROM v$database;
SELECT archiver FROM v$instance;

-- Processus ARC actifs
SELECT pname, pid FROM v$process
WHERE pname LIKE &#x27;ARC%&#x27;;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir les processus Oracle en bonne santé. Suivez-la régulièrement pour anticiper les problèmes.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le score de santé des processus dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Contrôler que les 5 processus essentiels sont actifs (PMON, SMON, LGWR, DBW0, CKPT)</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier l'utilisation des slots PROCESSES (seuil d'alerte &gt; 80%)</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Contrôler la consommation PGA totale vs PGA_AGGREGATE_TARGET</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Vérifier que les processus ARCn sont actifs (si mode ARCHIVELOG)</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser les sessions inactives depuis plus de 24h et les terminer</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Vérifier le pic d'utilisation PROCESSES (max_utilization dans v$resource_limit)</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Contrôler les jobs planifiés (DBA_SCHEDULER_RUNNING_JOBS) et détecter les blocages</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Analyser l'évolution de la PGA totale sur la semaine</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Vérifier les processus Jnnn (jobs) : nombre normal vs anormal</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Contrôler l'espace d'archivage si mode ARCHIVELOG</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Comparer l'utilisation actuelle de PROCESSES avec la baseline documentée</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Évaluer si PROCESSES et SESSIONS doivent être redimensionnés</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Réviser les profils utilisateur (IDLE_TIME, SESSIONS_PER_USER)</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Analyser la croissance du nombre de sessions sur le mois</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Évaluer si le Shared Server serait bénéfique (&gt; 500 sessions)</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Vérifier la configuration JOB_QUEUE_PROCESSES vs charge de jobs réelle</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Planifier les évolutions : ajout mémoire, augmentation PROCESSES, optimisation PGA</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Documentez le nombre de processus en fonctionnement normal (baseline) pour chaque instance.</li><li>Configurez IDLE_TIME dans les profils pour éviter l'accumulation de sessions zombies.</li><li>Surveillez v$resource_limit régulièrement : si max_utilization approche limit_value, augmentez PROCESSES.</li><li>Utilisez le Resource Manager pour limiter les connexions par groupe de consommateurs en environnement Enterprise.</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>oradbmon surveille automatiquement les processus essentiels, l'utilisation des slots PROCESSES, la consommation PGA et l'état de l'archiveur. Le score de santé des processus est calculé à chaque consultation.</p></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Qu'est-ce que le score de santé des processus oradbmon ?</p><p class="gp">Le score est calculé à partir de plusieurs métriques : présence des processus essentiels (40%), disponibilité des slots PROCESSES (30%), efficacité mémoire PGA (20%) et santé des processus système (10%). Un score ≥ 80% est considéré comme sain.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Pourquoi PMON est-il le processus le plus important ?</p><p class="gp">PMON (Process Monitor) est le premier processus démarré et le dernier arrêté. Il nettoie les processus échoués, libère les verrous et enregistre l'instance dans le listener. Son absence signifie que l'instance Oracle n'est pas démarrée.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Pourquoi je vois plusieurs processus ARC ?</p><p class="gp">Oracle crée plusieurs processus ARCn pour archiver les redo logs en parallèle. Le nombre est contrôlé par LOG_ARCHIVE_MAX_PROCESSES (défaut : 4). Cela améliore les performances d'archivage sur les bases à forte activité transactionnelle.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Pourquoi je ne vois pas de processus ARC ?</p><p class="gp">Si aucun processus ARC n'est visible, votre base est en mode NOARCHIVELOG. Les redo logs ne sont pas archivés, ce qui empêche la récupération au point dans le temps (PITR). Recommandé : activer ARCHIVELOG en production.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Qu'est-ce que l'erreur ORA-00020 ?</p><p class="gp">ORA-00020 signifie que le nombre maximum de processus autorisé est atteint (paramètre PROCESSES). Les nouveaux utilisateurs ne peuvent plus se connecter. Solution immédiate : terminer les sessions inactives. Solution permanente : augmenter PROCESSES dans le SPFILE et redémarrer.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre PROCESSES et SESSIONS ?</p><p class="gp">PROCESSES limite les processus OS pouvant se connecter à Oracle. SESSIONS limite les sessions logiques. Oracle calcule SESSIONS = 1.5 × PROCESSES + 22 par défaut. Augmentez PROCESSES, et SESSIONS suivra automatiquement.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Comment détecter une fuite mémoire ?</p><p class="gp">Surveillez pga_alloc_mem dans v$process. Si un processus voit sa PGA croître continuellement sans se stabiliser, il peut y avoir une fuite mémoire dans l'application. Comparez la PGA allouée vs utilisée (pga_alloc_mem vs pga_used_mem).</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Les processus MMON et MMNL sont-ils importants ?</p><p class="gp">MMON collecte les snapshots AWR et MMNL l'assiste. Ils ne sont pas aussi critiques que PMON ou LGWR, mais leur absence empêche la collecte de statistiques de performance. Le diagnostic Oracle sera plus difficile sans eux.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Pourquoi les métriques du système d'exploitation ne sont-elles pas affichées ?</p><p class="gp">oradbmon supervise à distance via le protocole Oracle Net, sans agent sur le serveur : les données proviennent des vues Oracle standard (V$PROCESS, V$SESSION), en lecture seule. Les mesures propres au système d'exploitation (CPU par processus, mémoire résidente) n'appartiennent pas à ces vues et ne sont donc pas affichées. C'est un choix de conception : rien n'est installé ni exécuté sur vos serveurs de bases.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment optimiser le nombre de processus ?</p><p class="gp">Stratégie : 1) Configurer IDLE_TIME pour éliminer les sessions zombies, 2) Utiliser le connection pooling côté application, 3) Envisager le Shared Server si &gt; 500 sessions, 4) Dimensionner PROCESSES à 110% du pic observé + 50 pour les processus background.</p></div></div></div>`,
  },
  logging: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">ARCHIVELOG</p><p class="gterm-d">Mode de fonctionnement Oracle qui archive automatiquement les journaux REDO remplis via le processus ARCn. Indispensable pour la récupération point-in-time (PITR), les sauvegardes à chaud (RMAN) et la réplication Data Guard. Vérifiable via V$DATABASE.LOG_MODE.</p></div><div class="gterm-card"><p class="gterm-t">NOARCHIVELOG</p><p class="gterm-d">Mode par défaut sans archivage des journaux REDO. Les anciens REDO sont écrasés lors du log switch — impossible de récupérer les données après le dernier backup à froid. Acceptable uniquement en développement/test, jamais en production.</p></div><div class="gterm-card"><p class="gterm-t">REDO LOG</p><p class="gterm-d">Fichiers circulaires écrits par le processus LGWR (Log Writer) qui enregistrent toutes les modifications de la base en temps réel. Oracle les rejoue lors du crash recovery (instance recovery). Visible dans V$LOG (statut, taille, séquence) et V$LOGFILE (chemin physique).</p></div><div class="gterm-card"><p class="gterm-t">Groupe REDO</p><p class="gterm-d">Ensemble logique d'un ou plusieurs fichiers REDO (membres). Oracle écrit séquentiellement d'un groupe au suivant (log switch). Minimum recommandé : 3 groupes pour éviter les « checkpoint not complete ». Taille typique : 200 MB (PME) à 1 GB (Enterprise).</p></div><div class="gterm-card"><p class="gterm-t">Membre REDO</p><p class="gterm-d">Copie physique d'un fichier REDO dans un groupe. Le multiplexage (2+ membres par groupe sur des disques distincts) protège contre les pannes disque. Oracle écrit simultanément dans tous les membres d'un groupe. Visible dans V$LOGFILE avec le GROUP# associé.</p></div><div class="gterm-card"><p class="gterm-t">Log Switch</p><p class="gterm-d">Basculement automatique d'un groupe REDO au suivant quand le groupe courant est plein. En mode ARCHIVELOG, le processus ARCn archive le groupe précédent. Fréquence cible : < 4 switches/heure. Historique consultable dans V$LOG_HISTORY.</p></div><div class="gterm-card"><p class="gterm-t">UNDO / Rollback</p><p class="gterm-d">Segments dans le tablespace UNDO qui conservent les anciennes versions des données modifiées. Permettent le ROLLBACK des transactions et la lecture cohérente (MVCC). Dimensionnés par le paramètre UNDO_RETENTION. Statistiques dans V$UNDOSTAT.</p></div><div class="gterm-card"><p class="gterm-t">Rétention UNDO</p><p class="gterm-d">Paramètre UNDO_RETENTION (en secondes) définissant la durée de conservation des données UNDO après COMMIT. Valeur par défaut : 900s (15 min). Protège les requêtes longues contre ORA-01555 (Snapshot too old). Modifiable en ligne : ALTER SYSTEM SET UNDO_RETENTION.</p></div><div class="gterm-card"><p class="gterm-t">FRA (Flash Recovery Area)</p><p class="gterm-d">Zone de stockage unifiée gérée par Oracle (paramètre DB_RECOVERY_FILE_DEST) pour les archives REDO, backups RMAN et flashback logs. Dimensionnement automatique avec seuils d'alerte à 85% et 97%. Usage consultable via V$RECOVERY_FILE_DEST.</p></div><div class="gterm-card"><p class="gterm-t">LOG_ARCHIVE_DEST</p><p class="gterm-d">Paramètre Oracle définissant la destination d'archivage des REDO logs (jusqu'à 31 destinations). Alternative à la FRA, permet l'archivage vers un répertoire local, un ASM diskgroup, ou un standby Data Guard. Prioritaire sur DB_RECOVERY_FILE_DEST si défini.</p></div><div class="gterm-card"><p class="gterm-t">PITR (Point-In-Time Recovery)</p><p class="gterm-d">Technique de restauration RMAN à un instant précis (timestamp ou SCN). Nécessite mode ARCHIVELOG + backup complet. Commande : RMAN> RECOVER DATABASE UNTIL TIME. Permet de revenir avant une suppression accidentelle de données (DROP TABLE, DELETE).</p></div><div class="gterm-card"><p class="gterm-t">ORA-30036</p><p class="gterm-d">Erreur Oracle « unable to extend undo segment ». Se produit quand le tablespace UNDO est plein et ne peut pas s'étendre. Causes : transactions volumineuses, rétention trop longue, tablespace sous-dimensionné ou AUTOEXTEND désactivé. Impact : arrêt des INSERT/UPDATE/DELETE.</p></div></div>`,
    what: `<p class="gp">La journalisation Oracle repose sur trois mécanismes complémentaires qui garantissent l'intégrité, la récupérabilité et la cohérence des données. Comprendre ces mécanismes est essentiel pour tout administrateur.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">REDO LOG — Le carnet de bord</h5><p class="gp">Comme le carnet de bord d'un pilote d'avion, les REDO LOG enregistrent chaque opération (INSERT, UPDATE, DELETE) en temps réel. Si la base s'arrête brutalement (crash, coupure de courant), Oracle rejoue ces enregistrements au redémarrage pour garantir qu'aucune donnée validée (COMMIT) n'est perdue.</p></div><div class="ginfo green"><h5 class="gh5">ARCHIVELOG — La photocopieuse</h5><p class="gp">En mode ARCHIVELOG, Oracle copie automatiquement chaque REDO LOG rempli avant de le réutiliser. Ces archives permettent la récupération point-in-time (PITR) : revenir à un instant précis, même des jours en arrière. Sans ARCHIVELOG, les REDO sont écrasés et la récupération se limite au dernier backup à froid.</p></div><div class="ginfo amber"><h5 class="gh5">UNDO — Le Ctrl+Z</h5><p class="gp">Les segments UNDO conservent les anciennes valeurs des données modifiées. Ils permettent d'annuler une transaction (ROLLBACK) et garantissent la lecture cohérente (MVCC) : une requête longue voit toujours les données telles qu'elles étaient au début de sa lecture, même si d'autres transactions les modifient.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Impact sur la récupérabilité</h5><p class="gp">Sans ARCHIVELOG activé en production, toutes les données entre le dernier backup et un crash sont perdues — potentiellement des heures de transactions. La FRA saturée (ORA-19815) bloque l'archivage et peut figer la base entièrement.</p><ul class="glist"><li>• NOARCHIVELOG : récupération impossible après le dernier backup</li><li>• FRA pleine (ORA-19815) : la base se fige (DB hang)</li><li>• Moins de 3 groupes REDO : risque de gel (checkpoint not complete)</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact sur les transactions</h5><p class="gp">Un UNDO sous-dimensionné provoque l'erreur ORA-30036 — les transactions échouent, les applications s'arrêtent. Le manque de multiplexage REDO crée un point unique de défaillance : un disque en panne = perte de la capacité d'écriture.</p></div><div class="ginfo yellow"><h5 class="gh5">Impact sur les performances</h5><p class="gp">Des switch REDO trop fréquents (&gt; 4/h) surchargent le processus d'archivage ARCn, génèrent de nombreux petits fichiers archives et dégradent les performances I/O. L'erreur ORA-01555 (Snapshot too old) interrompt les requêtes longues quand la rétention UNDO est insuffisante.</p></div>`,
    architecture: `<p class="gp">La journalisation Oracle repose sur des flux REDO (écriture) et UNDO (lecture cohérente) qui collaborent pour garantir l'intégrité des données. Voici l'architecture détaillée.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌──────────────────────────────────────────────────────────────────────┐
│                    FLUX REDO — De la modification à l&#x27;archive         │
│                                                                      │
│  ┌─────────────┐   ┌──────┐   ┌─────────────────┐   ┌──────────────┐│
│  │ Buffer Cache│──▶│ LGWR │──▶│ Redo Log Groups │──▶│  Archives    ││
│  │ (SGA)       │   │      │   │ (circulaire)    │   │ (FRA / dest) ││
│  └─────────────┘   └──────┘   └─────────────────┘   └──────────────┘│
│   DML en mémoire   Log Writer   Grp1→Grp2→Grp3→...   ARCn copie    │
│                                                        auto          │
│──────────────────────────────────────────────────────────────────────│
│                    FLUX UNDO — Read Consistency (MVCC)                │
│                                                                      │
│  ┌──────────────┐   ┌──────────────────┐   ┌───────────────────┐    │
│  │ Transaction  │──▶│ Rollback Segment │──▶│ Read Consistency  │    │
│  │ UPDATE t SET │   │ (anciennes val.) │   │ (MVCC)            │    │
│  │  col = new   │   │  col = old       │   │ Requête voit old  │    │
│  └──────────────┘   └──────────────────┘   └───────────────────┘    │
│   COMMIT/ROLLBACK    Rétention UNDO         SELECT concurrent       │
│   possible           (undo_retention)       données cohérentes      │
└──────────────────────────────────────────────────────────────────────┘</pre></div></div></div><div class="sy3"><div><p class="gp strong c-blue">Flux REDO — De la modification à l'archive</p><p class="gp">Les modifications (DML) passent par le Buffer Cache (SGA), sont écrites par LGWR dans les Redo Log Groups de façon circulaire. En mode ARCHIVELOG, le processus ARCn copie chaque groupe rempli vers les archives (FRA ou LOG_ARCHIVE_DEST) avant réutilisation.</p></div><div><p class="gp strong c-blue">Flux UNDO — Read Consistency (MVCC)</p><p class="gp">Chaque modification conserve l'ancienne valeur dans un Rollback Segment. Cela permet le ROLLBACK des transactions et la lecture cohérente (MVCC) : une requête longue voit les données telles qu'elles étaient au début de sa lecture, même si d'autres sessions les modifient.</p></div><div><p class="gp strong c-blue">FRA vs LOG_ARCHIVE_DEST</p><p class="gp">La FRA (Flash Recovery Area) est gérée automatiquement par Oracle : espace, purge RMAN, alertes. LOG_ARCHIVE_DEST_n offre un contrôle manuel total avec jusqu'à 31 destinations. Pour Data Guard, les deux coexistent souvent.</p></div><div><p class="gp strong c-blue">Log Switch et Archivage</p><p class="gp">Quand un groupe REDO est plein, Oracle bascule au suivant (log switch). En mode ARCHIVELOG, le processus ARCn archive le groupe précédent. Un switch toutes les 15-30 minutes est optimal — plus fréquent indique des REDO sous-dimensionnés.</p></div></div>`,
    best_practices: `<div class="sy3"><div><div>1</div><div><strong class="gstrong">Activer ARCHIVELOG en production</strong><p class="gp">C'est la condition sine qua non pour la récupération point-in-time et les backups à chaud (RMAN). Seuls les environnements de développement jetables peuvent rester en NOARCHIVELOG.</p></div></div><div><div>2</div><div><strong class="gstrong">Minimum 3 groupes REDO</strong><p class="gp">3 groupes minimum évitent les « checkpoint not complete ». Pour les charges élevées (OLTP), 4 à 6 groupes sont recommandés. Chaque groupe doit être dimensionné pour absorber 15-20 minutes d'activité.</p></div></div><div><div>3</div><div><strong class="gstrong">Multiplexer les REDO sur disques séparés</strong><p class="gp">Chaque groupe doit avoir au minimum 2 membres sur des disques physiquement distincts. En cas de panne d'un disque, Oracle continue d'écrire sur le membre restant sans interruption.</p></div></div><div><div>4</div><div><strong class="gstrong">Rétention UNDO &gt;= 30 minutes</strong><p class="gp">La valeur undo_retention doit couvrir la durée de la plus longue requête métier. 900 secondes (15 min) est le minimum ; 1800+ secondes est recommandé pour les rapports et ETL.</p></div></div><div><div>5</div><div><strong class="gstrong">Surveiller l'espace FRA (alerte &gt;80%)</strong><p class="gp">Configurer des alertes dès 80% d'utilisation de la FRA. Utiliser RMAN pour purger les archives obsolètes. Ne jamais supprimer manuellement les fichiers dans la FRA.</p></div></div><div><div>6</div><div><strong class="gstrong">Dimensionner REDO pour &lt;4 switch/h</strong><p class="gp">Un switch toutes les 15-30 minutes est optimal. Plus de 4 switch/h indique des REDO trop petits — augmenter la taille des groupes (ex : 200 MB → 500 MB).</p></div></div><div><div>7</div><div><strong class="gstrong">Tester régulièrement les restaurations</strong><p class="gp">Un backup non testé n'est pas un backup. Planifier des tests de restauration RMAN mensuels sur un environnement clone pour valider l'intégrité des archives et des backups.</p></div></div></div>`,
    commands: `<div><h5 class="gh5">Configuration</h5><div class="sql-block"><h5 class="sql-h5">Activer ARCHIVELOG (nécessite redémarrage)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier le mode actuel
SELECT LOG_MODE FROM V$DATABASE;

-- Activer ARCHIVELOG (MOUNT obligatoire)
SHUTDOWN IMMEDIATE;
STARTUP MOUNT;
ALTER DATABASE ARCHIVELOG;
ALTER DATABASE OPEN;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Ajouter un groupe REDO LOG</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Ajouter un groupe multiplexé (2 membres)
ALTER DATABASE ADD LOGFILE GROUP 4
  (&#x27;/u01/oradata/redo04a.log&#x27;,
   &#x27;/u02/oradata/redo04b.log&#x27;)
  SIZE 500M;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Configurer la rétention UNDO</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Augmenter la rétention UNDO à 30 minutes
ALTER SYSTEM SET UNDO_RETENTION = 1800 SCOPE=BOTH;

-- Garantir la rétention (empêche Oracle de réutiliser)
ALTER TABLESPACE UNDOTBS1 RETENTION GUARANTEE;</pre></div></div></div><div><h5 class="gh5">Monitoring</h5><div class="sql-block"><h5 class="sql-h5">État des groupes REDO (V$LOG)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT GROUP#, THREAD#, SEQUENCE#, BYTES/1024/1024 MB,
       MEMBERS, STATUS, ARCHIVED
FROM V$LOG ORDER BY GROUP#;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Statistiques UNDO (V$UNDOSTAT)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT TO_CHAR(BEGIN_TIME,&#x27;HH24:MI&#x27;) BEGIN_T,
       UNDOBLKS, TXNCOUNT, MAXQUERYLEN,
       EXPIREDBLKS, UNEXPIREDBLKS
FROM V$UNDOSTAT
WHERE ROWNUM &lt;= 12 ORDER BY BEGIN_TIME DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Usage FRA (V$RECOVERY_FILE_DEST)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT NAME, SPACE_LIMIT/1024/1024/1024 LIMIT_GB,
       SPACE_USED/1024/1024/1024 USED_GB,
       SPACE_RECLAIMABLE/1024/1024/1024 RECLAIMABLE_GB,
       ROUND(SPACE_USED/SPACE_LIMIT*100,1) PCT_USED
FROM V$RECOVERY_FILE_DEST;</pre></div></div></div><div><h5 class="gh5">Maintenance &amp; Diagnostic</h5><div class="sql-block"><h5 class="sql-h5">Forcer un switch et crosscheck</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Forcer un log switch manuel
ALTER SYSTEM SWITCH LOGFILE;

-- Crosscheck RMAN des archives
RMAN&gt; CROSSCHECK ARCHIVELOG ALL;
RMAN&gt; DELETE NOPROMPT EXPIRED ARCHIVELOG ALL;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Historique des switches (24h)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT TO_CHAR(FIRST_TIME,&#x27;YYYY-MM-DD HH24&#x27;) HOUR,
       COUNT(*) SWITCHES
FROM V$LOG_HISTORY
WHERE FIRST_TIME &gt; SYSDATE - 1
GROUP BY TO_CHAR(FIRST_TIME,&#x27;YYYY-MM-DD HH24&#x27;)
ORDER BY 1;</pre></div></div></div>`,
    strategies: `<div class="gcard teal"><h4 class="gh4">PME / Petites Bases (&lt; 100 GB)</h4><p class="gp note">Charge modérée, 10-50 utilisateurs, serveur dédié ou mutualisé</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• 3 groupes REDO x 100-200 MB</li><li>• Rétention UNDO : 900s (15 min)</li><li>• FRA : 10-20 GB</li><li>• Switch cible : 1-2/h</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration PME type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER DATABASE ADD LOGFILE GROUP 3 SIZE 200M;
ALTER SYSTEM SET UNDO_RETENTION = 900 SCOPE=BOTH;
ALTER SYSTEM SET DB_RECOVERY_FILE_DEST_SIZE = 20G;
-- Activer ARCHIVELOG (nécessite redémarrage en MOUNT)
SHUTDOWN IMMEDIATE;
STARTUP MOUNT;
ALTER DATABASE ARCHIVELOG;
ALTER DATABASE OPEN;</pre></div></div></div><div class="gcard blue"><h4 class="gh4">Enterprise / Grandes Bases (&gt; 500 GB)</h4><p class="gp note">500+ utilisateurs, charge élevée, serveur dédié, SLA strict</p><p class="gp strong c-blue">Configuration recommandée :</p><ul class="glist"><li>• 4-6 groupes REDO x 500 MB - 1 GB</li><li>• Rétention UNDO : 3600s (1h) ou plus</li><li>• FRA : 100 GB+ ou LOG_ARCHIVE_DEST</li><li>• Switch cible : &lt;2/h, REDO 15-30 min</li><li>• Multiplexage REDO : 2+ membres par groupe sur disques séparés</li><li>• Backup RMAN planifié avec politique de rétention</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration Enterprise type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>ALTER DATABASE ADD LOGFILE GROUP 4 (&#x27;redo04a.log&#x27;,&#x27;redo04b.log&#x27;) SIZE 1G;
ALTER DATABASE ADD LOGFILE GROUP 5 (&#x27;redo05a.log&#x27;,&#x27;redo05b.log&#x27;) SIZE 1G;
ALTER SYSTEM SET UNDO_RETENTION = 3600 SCOPE=BOTH;
ALTER SYSTEM SET DB_RECOVERY_FILE_DEST_SIZE = 200G;
-- Politique RMAN
RMAN&gt; CONFIGURE RETENTION POLICY TO RECOVERY WINDOW OF 7 DAYS;
RMAN&gt; CONFIGURE ARCHIVELOG DELETION POLICY TO BACKED UP 2 TIMES TO DISK;</pre></div></div></div>`,
    emergency: `<div class="gcard red"><h5 class="gh5 c-red"> FRA pleine — ORA-19815</h5><p class="gp">Si la Flash Recovery Area est saturée, l'archivage s'arrête. En cascade, les REDO ne peuvent plus être réutilisés et la base se fige complètement (DB hang).</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;utilisation de la FRA
SELECT NAME, SPACE_LIMIT/1024/1024/1024 LIMIT_GB,
       SPACE_USED/1024/1024/1024 USED_GB,
       ROUND(SPACE_USED/SPACE_LIMIT*100,1) PCT_USED
FROM V$RECOVERY_FILE_DEST;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Purger les archives obsolètes et augmenter si nécessaire
RMAN&gt; DELETE NOPROMPT OBSOLETE;
-- Si insuffisant, augmenter la taille
ALTER SYSTEM SET DB_RECOVERY_FILE_DEST_SIZE = 50G;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> ORA-30036 — UNDO extend failure</h5><p class="gp">Quand le tablespace UNDO est plein, les nouvelles transactions échouent avec ORA-30036. Impact : arrêt des applications métier, impossibilité d'insérer ou modifier des données.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;espace UNDO disponible
SELECT * FROM DBA_TABLESPACE_USAGE_METRICS
WHERE TABLESPACE_NAME LIKE &#x27;%UNDO%&#x27;;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Ajouter un datafile et identifier les grosses transactions
ALTER TABLESPACE UNDOTBS1 ADD DATAFILE SIZE 1G AUTOEXTEND ON;
-- Identifier les grosses transactions
SELECT * FROM V$UNDOSTAT ORDER BY UNDOBLKS DESC;</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> ORA-01555 — Snapshot too old</h5><p class="gp">Se produit quand une requête longue ne peut plus accéder aux anciennes versions des données (undo segments réutilisés). Augmenter la rétention et l'espace UNDO.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Augmenter la rétention UNDO à 1 heure
ALTER SYSTEM SET UNDO_RETENTION = 3600 SCOPE=BOTH;

-- Activer la garantie de rétention
ALTER TABLESPACE UNDOTBS1 RETENTION GUARANTEE;</pre></div></div></div><div class="gcard red"><h5 class="gh5 c-red"> Switch excessifs (&gt;10/h)</h5><p class="gp">Des basculements trop rapides surchargent le processus d'archivage (ARCn), génèrent de nombreux petits fichiers archives, et peuvent impacter les performances I/O.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier la fréquence des switches sur les dernières 24h
SELECT TO_CHAR(FIRST_TIME,&#x27;YYYY-MM-DD HH24&#x27;) HOUR,
       COUNT(*) SWITCHES
FROM V$LOG_HISTORY
WHERE FIRST_TIME &gt; SYSDATE - 1
GROUP BY TO_CHAR(FIRST_TIME,&#x27;YYYY-MM-DD HH24&#x27;)
ORDER BY 1;</pre></div></div></div><div class="mt3">oradbmon détecte automatiquement les problèmes de journalisation (NOARCHIVELOG, REDO insuffisants, UNDO saturé, FRA pleine) dans l'onglet Vue d'ensemble.</div>`,
    decision_tree: `<p class="gp">Quand le score de journalisation est inférieur à 80%, suivez cet arbre de décision pour identifier rapidement la cause.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>Score &lt; 80% ?
│
├── ARCHIVELOG désactivé ?
│   ├── OUI → Production ? → ACTIVER ARCHIVELOG (priorité 1)
│   └── NON ↓
│
├── REDO insuffisants ?
│   ├── &lt; 3 groupes ? → Ajouter des groupes (minimum 3)
│   ├── Non multiplexé ? → Ajouter des membres (2+ par groupe)
│   ├── Switch &gt; 4/h ? → Augmenter la taille des REDO
│   └── OK ↓
│
├── UNDO problématique ?
│   ├── Rétention &lt; 900s ? → ALTER SYSTEM SET UNDO_RETENTION = 1800
│   ├── Tablespace plein ? → Ajouter un datafile, activer AUTOEXTEND
│   ├── ORA-01555 ? → Augmenter rétention + espace
│   └── OK ↓
│
└── FRA / Archivage ?
    ├── FRA &gt; 80% ? → RMAN DELETE OBSOLETE, augmenter taille
    ├── Pas de FRA ? → Vérifier LOG_ARCHIVE_DEST
    └── OK → Revoir les seuils oradbmon</pre></div></div></div><div><div><h6>Chemin ARCHIVELOG</h6><p class="gp">Si NOARCHIVELOG en production → activer immédiatement. Nécessite un redémarrage en MOUNT.</p></div><div><h6>Chemin REDO</h6><p class="gp">Vérifier groupes (min 3), multiplexage (2+ membres) et fréquence switch (&lt;4/h). Ajuster la taille si nécessaire.</p></div><div><h6>Chemin UNDO</h6><p class="gp">Augmenter rétention (≥1800s), agrandir tablespace UNDO, activer AUTOEXTEND si ORA-30036.</p></div></div>`,
    sql_verification: `<div role="alert"><div><div>Exécutez ces requêtes pour vérifier les données affichées par oradbmon dans l'écran Journalisation.</div></div></div><div class="sql-block"><h5 class="sql-h5">Mode ARCHIVELOG (V$DATABASE)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT DBID, NAME, LOG_MODE, OPEN_MODE,
       PROTECTION_MODE, DATABASE_ROLE
FROM V$DATABASE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Groupes et membres REDO (V$LOG + V$LOGFILE)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT l.GROUP#, l.THREAD#, l.SEQUENCE#,
       l.BYTES/1024/1024 SIZE_MB, l.MEMBERS,
       l.STATUS, l.ARCHIVED,
       lf.MEMBER AS FILE_PATH
FROM V$LOG l
JOIN V$LOGFILE lf ON l.GROUP# = lf.GROUP#
ORDER BY l.GROUP#, lf.MEMBER;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Rétention et usage UNDO (V$UNDOSTAT)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Paramètre de rétention
SHOW PARAMETER UNDO_RETENTION;

-- Statistiques d&#x27;utilisation UNDO
SELECT TO_CHAR(BEGIN_TIME,&#x27;DD/MM HH24:MI&#x27;) PERIOD,
       UNDOBLKS, TXNCOUNT, MAXQUERYLEN,
       TUNED_UNDORETENTION
FROM V$UNDOSTAT
WHERE ROWNUM &lt;= 6 ORDER BY BEGIN_TIME DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Espace FRA (V$RECOVERY_FILE_DEST)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT NAME,
       SPACE_LIMIT/1024/1024 LIMIT_MB,
       SPACE_USED/1024/1024 USED_MB,
       SPACE_RECLAIMABLE/1024/1024 RECLAIMABLE_MB,
       NUMBER_OF_FILES,
       ROUND(SPACE_USED/SPACE_LIMIT*100,1) PCT_FULL
FROM V$RECOVERY_FILE_DEST;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir la journalisation Oracle en bonne santé. Suivez-la régulièrement pour anticiper les problèmes.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le score de journalisation oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Confirmer que le mode ARCHIVELOG est actif</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier la fréquence des switches (&lt;4/h)</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Contrôler l'utilisation de l'espace UNDO</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Vérifier l'espace disponible dans la FRA</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Valider que les backups RMAN des archives réussissent</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Analyser le dimensionnement des REDO (taille vs fréquence switch)</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Revoir la rétention UNDO vs durée des requêtes longues</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Purger les archives obsolètes (RMAN DELETE OBSOLETE)</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Vérifier le multiplexage REDO (2+ membres par groupe)</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Analyser l'historique des switches sur la semaine</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Planifier la capacité FRA vs croissance des archives</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Optimiser la rétention UNDO selon les statistiques V$UNDOSTAT</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Revoir le nombre et la taille des groupes REDO</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Évaluer la croissance mensuelle de la FRA</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Revoir la stratégie de backup et rétention RMAN</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Documenter la configuration journalisation pour l'équipe</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Tester une restauration RMAN point-in-time sur un clone</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Ne supprimez jamais manuellement des fichiers dans la FRA — utilisez RMAN pour la purge.</li><li>Documentez la configuration journalisation (mode, taille REDO, rétention UNDO) pour chaque instance.</li><li>Surveillez l'utilisation FRA à 80% via oradbmon — avant que la base ne se fige.</li><li>Testez la restauration RMAN point-in-time chaque mois — un backup non testé n'est pas un backup.</li></ul></div><div role="alert"><div><div>Avec oradbmon</div><div class="mt1">oradbmon surveille automatiquement le mode ARCHIVELOG, l'état des groupes REDO, la rétention UNDO et l'espace FRA. Le score de journalisation est calculé à chaque consultation.</div></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Pourquoi activer ARCHIVELOG en production ?</p><p class="gp">Sans ARCHIVELOG, les journaux REDO sont écrasés cycliquement. En cas de crash, vous ne pouvez récupérer que jusqu'au dernier backup à froid. Avec ARCHIVELOG, Oracle archive chaque journal avant de le réutiliser, permettant la récupération point-in-time (PITR) jusqu'à la seconde exacte du crash. C'est aussi requis pour les backups RMAN à chaud et Data Guard.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Combien de groupes REDO LOG faut-il ?</p><p class="gp">Minimum 3 groupes, idéalement 4-6 pour les charges élevées. Avec seulement 2 groupes, Oracle peut se retrouver bloqué (« checkpoint not complete ») en attendant l'archivage. La règle : chaque groupe doit tenir 15-30 minutes d'activité pour un switch ≤ 4/h.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Que signifie ORA-30036 ?</p><p class="gp">"Unable to extend undo segment" : le tablespace UNDO est plein. Causes : transactions volumineuses, rétention trop longue, ou espace insuffisant. Solution immédiate : ajouter un datafile au tablespace UNDO avec AUTOEXTEND ON. Solution pérenne : dimensionner selon V$UNDOSTAT.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Qu'est-ce que le multiplexage REDO ?</p><p class="gp">Le multiplexage consiste à avoir 2 copies ou plus (membres) de chaque groupe REDO sur des disques physiquement distincts. Si un disque tombe en panne, Oracle continue d'écrire sur l'autre membre sans interruption. C'est une protection essentielle contre la perte de données due à une défaillance hardware.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Comment calculer la taille idéale des REDO ?</p><p class="gp">Analysez V$LOG_HISTORY sur une semaine typique. La cible est 1 switch toutes les 15-30 minutes en période de pointe. Si vous avez 10 switch/h avec des REDO de 100 MB, passez à 500 MB (÷5 la fréquence). Formule : Taille = Volume_REDO_par_heure / Switches_cibles_par_heure.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Quelle rétention UNDO choisir ?</p><p class="gp">La rétention UNDO doit couvrir la durée de la plus longue requête métier. Consultez MAXQUERYLEN dans V$UNDOSTAT. Si vos rapports durent 20 minutes, configurez undo_retention = 1800 (30 min) minimum. Pour les ETL nocturnes, envisagez 3600s (1h) ou plus.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Différence FRA vs LOG_ARCHIVE_DEST ?</p><p class="gp">La FRA (Flash Recovery Area) est une zone gérée automatiquement par Oracle : elle centralise archives, backups RMAN, et flashback logs avec purge automatique des fichiers obsolètes. LOG_ARCHIVE_DEST_n offre un contrôle manuel total : vous choisissez le répertoire et gérez vous-même l'espace (scripts, cron). Pour Data Guard, les deux coexistent souvent.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Comment savoir si mon UNDO est trop petit ?</p><p class="gp">Surveillez V$UNDOSTAT : si UNEXPIREDBLKS représente plus de 85% de l'espace total, ou si TUNED_UNDORETENTION est nettement inférieur à UNDO_RETENTION, l'espace est trop juste. Les erreurs ORA-30036 ou ORA-01555 sont des signaux d'alarme clairs.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Que faire en cas de ORA-01555 ?</p><p class="gp">"Snapshot too old" signifie qu'une requête longue a besoin de données UNDO qui ont été écrasées. Solutions : augmenter undo_retention, agrandir le tablespace UNDO, activer RETENTION GUARANTEE, ou optimiser la requête pour qu'elle s'exécute plus vite.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Qu'est-ce que le score de journalisation oradbmon ?</p><p class="gp">Le score oradbmon évalue la configuration journalisation sur 100 points répartis entre ARCHIVELOG (mode actif, espace disponible), REDO LOG (nombre de groupes, multiplexage, fréquence switches) et UNDO (rétention, espace). Un score ≥ 80% signifie une configuration saine ; en dessous, consultez l'onglet Vue d'ensemble pour identifier les axes d'amélioration.</p></div></div></div>`,
  },
  waits: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">WAIT EVENT</p><p class="gterm-d">Événement d'attente Oracle enregistré dans V$SESSION et V$SYSTEM_EVENT. Décrit ce qu'un processus attend avant de pouvoir continuer (ex : db file sequential read = lecture disque via index). Chaque wait event appartient à une Wait Class.</p></div><div class="gterm-card"><p class="gterm-t">WAIT CLASS</p><p class="gterm-d">Catégorie regroupant les événements d'attente similaires. Oracle définit 11 classes : User I/O, System I/O, Concurrency, Application, Configuration, Network, Commit, Administrative, Scheduler, Cluster et Other. Permet un diagnostic rapide par famille.</p></div><div class="gterm-card"><p class="gterm-t">IDLE WAIT</p><p class="gterm-d">Attente inactive — le processus n'a rien à faire (ex : SQL*Net message from client). Normal et non problématique. oradbmon les filtre automatiquement pour n'afficher que les attentes significatives.</p></div><div class="gterm-card"><p class="gterm-t">NON-IDLE WAIT</p><p class="gterm-d">Attente active où le processus est bloqué par une ressource (I/O disque, verrou, mémoire). Signal de problème potentiel si la durée ou la fréquence est élevée. C'est ce qu'oradbmon surveille dans ce domaine.</p></div><div class="gterm-card"><p class="gterm-t">V$SESSION</p><p class="gterm-d">Vue système dynamique montrant les sessions actives et leur état d'attente actuel en temps réel. Source principale de l'onglet 'En direct'. Contient SID, username, event, wait_class, seconds_in_wait, sql_id.</p></div><div class="gterm-card"><p class="gterm-t">V$SYSTEM_EVENT</p><p class="gterm-d">Vue système agrégeant toutes les attentes cumulées depuis le démarrage de l'instance. Source de l'onglet 'Historique' et du score. Contient total_waits, time_waited et average_wait par événement.</p></div><div class="gterm-card"><p class="gterm-t">LATENCE I/O</p><p class="gterm-d">Temps moyen d'une opération d'entrée/sortie disque. Seuil standard Oracle : &lt; 10ms (OLTP). En dessous de 5ms = excellent (SSD/NVMe), 10-20ms = à surveiller, au-dessus de 20ms = goulot d'étranglement stockage probable.</p></div><div class="gterm-card"><p class="gterm-t">CONTENTION</p><p class="gterm-d">Conflit d'accès à une ressource partagée entre plusieurs sessions (latches, mutex, enqueues). Cause fréquente de dégradation de performance sous charge. La classe Concurrency dans V$SYSTEM_EVENT regroupe ces événements.</p></div><div class="gterm-card"><p class="gterm-t">ENQUEUE (VERROU)</p><p class="gterm-d">Mécanisme de verrouillage Oracle pour sérialiser l'accès aux ressources partagées. Les attentes enqueue (ex : enq: TX - row lock) indiquent des conflits de verrous entre sessions. Visible dans V$SESSION.blocking_session.</p></div><div class="gterm-card"><p class="gterm-t">DB TIME</p><p class="gterm-d">Temps total passé par toutes les sessions actives. Formule : DB Time = CPU Time + Wait Time. Métrique clé de charge Oracle. Un DB Time élevé avec un Wait Time significatif indique que la base passe plus de temps à attendre qu'à travailler.</p></div><div class="gterm-card"><p class="gterm-t">LATCH</p><p class="gterm-d">Verrou léger en mémoire protégeant les structures internes du SGA (shared pool, buffer cache). Les attentes latch (ex : latch free, latch: shared pool) indiquent une contention mémoire interne. Souvent lié à du SQL non optimisé ou un shared pool sous-dimensionné.</p></div><div class="gterm-card"><p class="gterm-t">ATTENTE MOYENNE (AVG/EVT)</p><p class="gterm-d">Durée moyenne d'un événement d'attente en millisecondes (time_waited / total_waits). Aide à évaluer la sévérité : un événement fréquent mais rapide (&lt; 1ms) est moins critique qu'un événement rare mais très lent (&gt; 100ms).</p></div></div>`,
    what: `<div class="sy4"><p class="gp">Un Événement d'Attente (Wait Event) est un signal Oracle indiquant qu'un processus ne peut pas immédiatement poursuivre son travail car il attend une ressource. C'est l'indicateur principal de performance d'une base Oracle.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Analogie : La file d'attente à la banque</h5><p class="gp">Imaginez une banque avec un seul guichet. Quand plusieurs clients arrivent en même temps, ils doivent faire la queue. En Oracle, c'est pareil : quand plusieurs sessions veulent accéder au même bloc de données, elles doivent attendre leur tour. Le temps passé dans la file = le 'temps d'attente'.</p></div><div class="ginfo green"><h5 class="gh5">Analogie : La circulation routière</h5><p class="gp">Comme sur une route, le trafic peut être fluide (idle waits = route vide) ou congestionné (non-idle waits = embouteillage). Un feu rouge (verrou) bloque temporairement la circulation. Un accident (contention) crée un embouteillage en cascade.</p></div><div class="ginfo amber"><h5 class="gh5">Analogie : L'hôpital</h5><p class="gp">Aux urgences, les patients sont triés par gravité. De même, les wait events ont des niveaux d'urgence : certains sont bénins (attente réseau client), d'autres critiques (I/O massif sur disque lent). Le score oradbmon est comme le diagnostic global du médecin.</p></div></div></div>`,
    why: `<div class="sy4"><div><h5 class="gh5">Impact sur les performances</h5><p class="gp">Les événements d'attente consomment du DB Time sans produire de travail utile. Une requête qui devrait s'exécuter en 1 seconde peut prendre 30 secondes si elle passe 97% de son temps en attente I/O.</p><ul class="glist"><li>• Temps de réponse dégradé pour toutes les requêtes</li><li>• Débit réduit (moins de transactions par seconde)</li><li>• Consommation CPU gaspillée par les processus en attente</li></ul></div><div><h5 class="gh5">Impact utilisateur</h5><p class="gp">Les utilisateurs subissent directement les attentes : écrans qui 'gèlent', rapports lents, timeouts applicatifs. En production, chaque seconde d'attente supplémentaire peut impacter des centaines d'utilisateurs simultanément.</p></div><div><h5 class="gh5">Effet cascade</h5><p class="gp">Une attente non résolue peut déclencher un effet domino : un verrou bloqué entraîne des sessions en attente, qui consomment de la mémoire, génèrent des latches, ralentissant davantage le système. La détection précoce empêche l'escalade.</p></div></div>`,
    architecture: `<div class="sy4"><div class="ginfo purple"><h5 class="gh5">DB Time = CPU Time + Wait Time</h5><p class="gp">Le DB Time est la métrique fondamentale. Il représente le temps total passé par toutes les sessions actives. Il se décompose en temps CPU (travail utile) et temps d'attente (attente de ressources).</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌─────────────────────────────────────────────┐
│              DB TIME (total)                │
├─────────────────────┬───────────────────────┤
│    CPU TIME         │     WAIT TIME         │
│  (travail utile)    │  (attente ressources) │
└─────────────────────┴───────────────────────┘
                      │
        ┌─────────────┴──────────────┐
        │    11 WAIT CLASSES         │
        ├────────────────────────────┤
        │ User I/O    | System I/O  │
        │ Concurrency | Application │
        │ Commit      | Network     │
        │ Configuration | Admin     │
        │ Scheduler   | Cluster     │
        │ Other                     │
        └────────────────────────────┘</pre></div></div></div></div><div><h5 class="gh5">Vues système principales</h5><div class="sy2"><p><strong>V$SESSION</strong> — Attentes en cours, par session (temps réel)</p><p><strong>V$SYSTEM_EVENT</strong> — Statistiques cumulées depuis le démarrage (tendances)</p><p><strong>V$SESSION_EVENT</strong> — Statistiques par session (diagnostic ciblé)</p><p><strong>V$ACTIVE_SESSION_HISTORY</strong> — Échantillonnage des sessions actives chaque seconde (ASH)</p></div></div></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Surveillez les ratios, pas les valeurs absolues</strong><p class="gp">Un nombre élevé d'attentes n'est pas forcément problématique. Ce qui compte, c'est le ratio Wait Time / DB Time. Si 80% du DB Time est en attente, il y a un problème même avec peu d'attentes.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Distinguez le symptôme de la cause</strong><p class="gp">Un événement d'attente est un symptôme, pas la cause. Un excès de 'db file sequential read' peut indiquer un index manquant, un plan d'exécution dégradé, ou un disque lent. Cherchez la cause racine.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Établissez une baseline</strong><p class="gp">Capturez les métriques d'attente en période normale. Sans baseline, impossible de détecter les anomalies. Comparez toujours les valeurs actuelles avec la baseline.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Priorisez par impact</strong><p class="gp">Concentrez-vous sur le top 5 des événements d'attente par temps total. Un événement d'attente représentant 1% du DB Time ne mérite pas d'investigation, même s'il a un nom alarmant.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">N'ignorez pas les attentes 'normales'</strong><p class="gp">Certaines attentes sont normales (log file sync lors d'un COMMIT, db file sequential read pour les index). Mais une augmentation soudaine de ces attentes normales signale un changement.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Corrélez avec les changements récents</strong><p class="gp">Une dégradation soudaine des attentes coïncide souvent avec un changement : mise à jour applicative, migration de données, nouveau batch, modification de paramètre Oracle.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Documentez les résolutions</strong><p class="gp">Chaque problème d'attente résolu doit être documenté : symptômes, cause racine, solution appliquée. Cette base de connaissances accélère le diagnostic des incidents futurs.</p></div></li></ul>`,
    commands: `<div class="sql-block"><h5 class="sql-h5">Top 10 des événements d'attente (cumulé)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT * FROM (
    SELECT event,
           total_waits,
           ROUND(time_waited_micro / 1e6, 2) AS time_waited_sec,
           ROUND(time_waited_micro / NULLIF(total_waits, 0) / 1e3, 2) AS avg_wait_ms,
           wait_class
    FROM   v$system_event
    WHERE  wait_class != &#x27;Idle&#x27;
    ORDER  BY time_waited_micro DESC
) WHERE ROWNUM &lt;= 10;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sessions actuellement en attente</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT s.sid, s.serial#, s.username,
       s.event, s.wait_class,
       s.seconds_in_wait,
       s.state, s.sql_id
FROM   v$session s
WHERE  s.status = &#x27;ACTIVE&#x27;
AND    s.wait_class != &#x27;Idle&#x27;
ORDER  BY s.seconds_in_wait DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Distribution par classe d'attente</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT wait_class,
       COUNT(*)           AS total_events,
       SUM(total_waits)   AS total_waits,
       ROUND(SUM(time_waited_micro) / 1e6, 2) AS total_sec
FROM   v$system_event
WHERE  wait_class != &#x27;Idle&#x27;
GROUP  BY wait_class
ORDER  BY total_sec DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Latence I/O par fichier</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT f.file_name,
       s.phyrds,
       s.readtim,
       CASE WHEN s.phyrds &gt; 0
            THEN ROUND(s.readtim / s.phyrds * 10, 2)
            ELSE 0 END AS avg_read_ms,
       s.phywrts,
       CASE WHEN s.phywrts &gt; 0
            THEN ROUND(s.writetim / s.phywrts * 10, 2)
            ELSE 0 END AS avg_write_ms
FROM   v$filestat s
JOIN   dba_data_files f ON s.file# = f.file_id
ORDER  BY avg_read_ms DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sessions bloquantes</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT l1.sid AS blocking_sid,
       s1.username AS blocking_user,
       l2.sid AS waiting_sid,
       s2.username AS waiting_user,
       s2.event,
       s2.seconds_in_wait
FROM   v$lock l1
JOIN   v$lock l2 ON l1.id1 = l2.id1
       AND l1.id2 = l2.id2
JOIN   v$session s1 ON l1.sid = s1.sid
JOIN   v$session s2 ON l2.sid = s2.sid
WHERE  l1.block = 1
AND    l2.request &gt; 0;</pre></div></div>`,
    strategies: `<div class="sy4"><div class="gcard teal"><h4 class="gh4">PME / Petites bases (&lt; 100 Go)</h4><p class="gp note">10-50 utilisateurs, croissance modérée</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• Surveillez le top 5 des attentes quotidiennement</li><li>• Alertez si une attente dépasse 50% du DB Time</li><li>• Vérifiez la latence I/O une fois par semaine</li><li>• Maintenez les statistiques à jour (DBMS_STATS)</li><li>• Dimensionnez le SGA pour minimiser les lectures physiques</li></ul><p class="gp strong">Exemple de vérification :</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Ratio CPU vs Wait Time
SELECT ROUND(
  (SELECT value FROM v$sysstat WHERE name = &#x27;DB time&#x27;) /
  NULLIF((SELECT value FROM v$sysstat WHERE name = &#x27;CPU used by this session&#x27;), 0)
, 2) AS db_time_cpu_ratio
FROM dual;</pre></div></div></div><div><h4 class="gh4">Entreprise / Grandes bases (&gt; 500 Go)</h4><p class="gp note">100+ utilisateurs, charge élevée, serveur dédié ou RAC</p><p class="gp strong c-blue">Configuration recommandée :</p><ul class="glist"><li>• Séparez les I/O : datafiles, tempfiles, redo logs sur des disques/LUN différents</li><li>• Configurez des alertes automatiques sur les classes critiques (Concurrency, Configuration)</li><li>• Dimensionnez le buffer cache pour maintenir un hit ratio &gt; 95% (V$SYSSTAT)</li><li>• Surveillez en continu les sessions bloquantes (V$SESSION.blocking_session)</li><li>• Planifiez la collecte de statistiques (DBMS_STATS) en heures creuses</li><li>• Comparez les métriques V$SYSTEM_EVENT avec la baseline mensuelle</li></ul><p class="gp strong">Analyse de tendance (aucune licence requise) :</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Comparer les top waits avec la baseline
SELECT * FROM (
    SELECT event, total_waits, time_waited,
      ROUND(time_waited / NULLIF(total_waits, 0) * 10, 2) AS avg_wait_ms
    FROM v$system_event
    WHERE wait_class != &#x27;Idle&#x27;
    ORDER BY time_waited DESC
) WHERE ROWNUM &lt;= 10;

-- Buffer cache hit ratio (cible &gt; 95%)
SELECT ROUND(1 - (phy.value / (cur.value + con.value + phy.value)), 4) * 100 AS hit_ratio
FROM v$sysstat phy, v$sysstat cur, v$sysstat con
WHERE phy.name = &#x27;physical reads&#x27;
  AND cur.name = &#x27;db block gets&#x27;
  AND con.name = &#x27;consistent gets&#x27;;</pre></div></div></div></div>`,
    emergency: `<div><h5 class="gh5 c-red"> I/O massif — 'db file sequential/scattered read' dominant</h5><p class="gp">Les lectures physiques monopolisent le DB Time (&gt; 80%). Les requêtes sont très lentes, les utilisateurs signalent des timeouts.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les requêtes les plus consommatrices en I/O
SELECT * FROM (
    SELECT sql_id, disk_reads, executions,
           ROUND(disk_reads/NULLIF(executions,0)) AS reads_per_exec
    FROM v$sql
    WHERE disk_reads &gt; 0
    ORDER BY disk_reads DESC
) WHERE ROWNUM &lt;= 5;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier le buffer cache hit ratio (cible &gt; 95%)
SELECT ROUND(1 - (phy.value / (cur.value + con.value + phy.value)), 4) * 100 AS hit_ratio
FROM v$sysstat phy, v$sysstat cur, v$sysstat con
WHERE phy.name = &#x27;physical reads&#x27;
  AND cur.name = &#x27;db block gets&#x27;
  AND con.name = &#x27;consistent gets&#x27;;</pre></div></div></div><div><h5 class="gh5 c-orange"> Contention de verrous — 'enq: TX' dominant</h5><p class="gp">Plusieurs sessions se bloquent mutuellement. Les transactions ne peuvent pas aboutir. Impact utilisateur direct.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les sessions bloquantes et bloquées
SELECT blocking_session, sid, serial#, username,
       event, seconds_in_wait
FROM v$session
WHERE blocking_session IS NOT NULL
ORDER BY seconds_in_wait DESC;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Terminer une session bloquante (si inactive &gt; 30 min)
ALTER SYSTEM KILL SESSION &#x27;&lt;sid&gt;,&lt;serial#&gt;&#x27; IMMEDIATE;</pre></div></div></div><div><h5 class="gh5 c-yellow"> Pic de "log file sync" — Commits lents</h5><p class="gp">Chaque COMMIT prend trop longtemps. Le processus LGWR ne suit pas le rythme des écritures redo log.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier la latence des redo logs
SELECT event,
       ROUND(average_wait * 10, 2) AS avg_ms,
       total_waits
FROM v$system_event
WHERE event LIKE &#x27;log file%&#x27;
ORDER BY time_waited DESC;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier la taille et le nombre de redo log groups
SELECT group#, bytes/1024/1024 AS size_mb, status
FROM v$log
ORDER BY group#;</pre></div></div></div><div class="gcard purple"><h5 class="gh5 c-purple"> Tempête de sessions — Sessions en attente massive</h5><p class="gp">Le nombre de sessions en attente explose soudainement. L'instance devient non-réactive.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier la classe d&#x27;attente dominante
SELECT wait_class, COUNT(*) AS sessions_waiting
FROM v$session
WHERE wait_class != &#x27;Idle&#x27;
GROUP BY wait_class
ORDER BY COUNT(*) DESC;</pre></div></div><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier si un job batch monopolise les ressources
SELECT * FROM (
    SELECT sid, serial#, username, program, event,
           seconds_in_wait
    FROM v$session
    WHERE status = &#x27;ACTIVE&#x27; AND username IS NOT NULL
    ORDER BY seconds_in_wait DESC
) WHERE ROWNUM &lt;= 10;</pre></div></div></div><div class="mt3">oradbmon détecte automatiquement les augmentations de charge anormales et les sessions bloquées pour faciliter un diagnostic rapide.</div>`,
    decision_tree: `<p class="gp">Quand le score des attentes est inférieur à 80%, suivez cet arbre de décision pour identifier rapidement la cause.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>Score Attentes &lt; 80% ?
│
├── Latence I/O élevée (&gt; 10ms) ?
│   ├── OUI → Vérifier le stockage (SSD recommandé)
│   ├── Buffer cache hit ratio &lt; 95% ? → ALTER SYSTEM SET db_cache_size = 2G
│   ├── Full table scans excessifs ? → Créer les index manquants
│   └── OK ↓
│
├── Sessions bloquées (&gt; 60s) ?
│   ├── OUI → SELECT blocking_session FROM v$session WHERE blocking_session IS NOT NULL
│   ├── Verrou applicatif ? → Contacter le propriétaire, revoir la logique
│   ├── Si nécessaire → ALTER SYSTEM KILL SESSION &#x27;sid,serial#&#x27; IMMEDIATE
│   └── OK ↓
│
├── Classe dominante problématique ?
│   ├── Concurrency &gt; 30% → Contention mémoire/latches, vérifier shared pool
│   ├── Configuration &gt; 30% → Paramètres Oracle sous-dimensionnés
│   ├── Application &gt; 30% → Verrous explicites applicatifs (LOCK TABLE)
│   └── OK ↓
│
└── Score sessions critiques bas ?
    ├── Sessions &gt; 5 min → Identifier avec V$SESSION (seconds_in_wait &gt; 300)
    ├── Sessions &gt; 1 min → Surveiller l&#x27;évolution
    └── OK → Revoir les seuils oradbmon</pre></div></div></div><div class="mt4"><div><h6 class="mb1">Chemin I/O</h6><p class="gp">Vérifiez le stockage, le buffer cache (&gt; 95%), les index manquants. Objectif latence &lt; 10ms.</p></div><div><h6 class="mb1">Chemin Verrous</h6><p class="gp">Identifiez blocking_session, contactez le propriétaire, tuez si nécessaire. Revoyez la logique applicative.</p></div><div><h6 class="mb1">Chemin Classes</h6><p class="gp">Analysez la classe dominante (Concurrency, Configuration, Application). Ajustez les paramètres Oracle concernés.</p></div></div>`,
    sql_verification: `<div role="alert"><div><div>Exécutez ces requêtes pour vérifier les données affichées par oradbmon dans l'écran Attentes.</div></div></div><h5 class="gh5">Sessions en attente (V$SESSION)</h5><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(*) AS sessions_waiting
FROM   v$session
WHERE  wait_class != &#x27;Idle&#x27;
AND    username IS NOT NULL;</pre></div></div><h5 class="gh5">Distribution par classe (V$SYSTEM_EVENT)</h5><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT wait_class,
       COUNT(*) AS event_count,
       SUM(total_waits) AS total_waits,
       ROUND(SUM(time_waited) / 100, 2) AS total_seconds,
       ROUND(RATIO_TO_REPORT(SUM(time_waited)) OVER() * 100, 1) AS pct
FROM   v$system_event
WHERE  wait_class != &#x27;Idle&#x27;
GROUP  BY wait_class
ORDER  BY total_seconds DESC;</pre></div></div><h5 class="gh5">Top événements d'attente (V$SYSTEM_EVENT)</h5><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT * FROM (
    SELECT event, wait_class,
           total_waits,
           ROUND(time_waited / 100, 2) AS total_seconds,
           ROUND(average_wait * 10, 2) AS avg_ms
    FROM   v$system_event
    WHERE  wait_class != &#x27;Idle&#x27;
    ORDER  BY time_waited DESC
) WHERE ROWNUM &lt;= 20;</pre></div></div><h5 class="gh5">Latence I/O moyenne (V$SYSTEM_EVENT)</h5><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT ROUND(
    SUM(CASE WHEN wait_class IN (&#x27;User I/O&#x27;,&#x27;System I/O&#x27;) THEN time_waited ELSE 0 END) /
    NULLIF(SUM(CASE WHEN wait_class IN (&#x27;User I/O&#x27;,&#x27;System I/O&#x27;) THEN total_waits ELSE 0 END), 0)
    * 10, 2) AS avg_io_latency_ms
FROM v$system_event
WHERE wait_class != &#x27;Idle&#x27;;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir la performance des attentes de votre base Oracle en bonne santé. Suivez-la régulièrement pour anticiper les problèmes.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le nombre de sessions en attente active (non-idle)</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Confirmer qu'aucune session n'est bloquée depuis plus de 5 minutes</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Contrôler la latence I/O moyenne (cible &lt; 10 ms)</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Vérifier les top 5 wait events et leur évolution</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Consulter le score de santé des attentes dans oradbmon</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Comparer les wait events avec la baseline de référence</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Analyser les tendances d'attente sur la semaine écoulée</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Vérifier la distribution par classe d'attente (changements anormaux)</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Rechercher l'apparition de nouveaux wait events inhabituels</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Valider que les seuils d'alerte sont adaptés à la charge actuelle</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Exporter un rapport des attentes pour archivage et suivi</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Analyser complètement le profil d'attente de la base (toutes les classes)</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Vérifier les performances du sous-système de stockage (IOPS, latence)</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Revoir les requêtes SQL les plus consommatrices en attentes</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Vérifier les paramètres Oracle liés aux performances (SGA, PGA, cursors)</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Comparer les métriques d'attente avec le mois précédent</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Mettre à jour la documentation des incidents et résolutions</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Planifier les améliorations identifiées (index, paramètres, stockage)</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Astuces Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Conservez un historique des métriques V$SYSTEM_EVENT pour comparer les tendances sur 30 jours minimum</li><li>Créez des scripts de diagnostic réutilisables pour les incidents récurrents</li><li>Testez les changements de paramètres en environnement de test avant la production</li><li>Maintenez une matrice de corrélation : événement d'attente → cause probable → solution validée</li></ul></div><div role="alert"><div><div>Avec oradbmon</div><div class="mt1">oradbmon surveille en continu les événements d'attente et calcule automatiquement le score de santé des attentes. Les classes problématiques sont détectées et signalées, vous permettant de vous concentrer sur la résolution plutôt que la détection.</div></div></div></div></div>`,
    faq: `<div class="sy3"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Qu'est-ce qu'un événement d'attente en termes simples ?</p><p class="gp">Un événement d'attente est un signal Oracle enregistré dans V$SESSION indiquant qu'un processus attend une ressource (disque, mémoire, verrou) avant de pouvoir continuer. Oracle définit plus de 1 000 événements d'attente différents, regroupés en 11 classes (User I/O, Concurrency, etc.). oradbmon filtre automatiquement les attentes inactives (idle) pour n'afficher que les attentes significatives.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Tous les événements d'attente sont-ils problématiques ?</p><p class="gp">Non. Oracle distingue les 'idle waits' (le processus n'a rien à faire, ex : SQL*Net message from client) des 'non-idle waits' (le processus est bloqué par une ressource). Seuls les non-idle waits élevés signalent un problème. De plus, certains non-idle waits comme 'db file sequential read' sont normaux en quantité modérée sur une base OLTP — c'est leur latence et leur proportion qui déterminent s'il y a un problème.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Comment lire le score de santé des attentes ?</p><p class="gp">Le score oradbmon évalue les attentes sur 100 points répartis entre : Latence I/O (40 pts — seuil standard Oracle &lt; 10ms pour OLTP), Sessions critiques (30 pts — sessions bloquées &gt; 5 min), et Classes problématiques (30 pts — Concurrency, Configuration, Application). Un score ≥ 80% signifie une situation saine ; en dessous, consultez l'onglet Analyse pour les recommandations.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Que signifie 'db file sequential read' ?</p><p class="gp">C'est la lecture d'un seul bloc de données depuis le disque (8 Ko par défaut), typiquement lors d'un accès par index (INDEX UNIQUE SCAN, INDEX RANGE SCAN). C'est l'une des attentes les plus fréquentes et souvent normale sur une base OLTP. Elle devient problématique si : la latence moyenne dépasse 10ms (stockage lent), ou le nombre est excessif (index manquants). Vérifiez avec : SELECT sql_id, disk_reads FROM v$sql ORDER BY disk_reads DESC.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre User I/O et System I/O ?</p><p class="gp">User I/O couvre les lectures/écritures demandées par les requêtes utilisateurs : db file sequential read (index), db file scattered read (full scan), direct path read (tri, hash join). System I/O couvre les opérations internes Oracle : log file parallel write (LGWR écrit les redo logs), control file sequential read (lecture du fichier de contrôle). Un User I/O dominant est typique en OLTP ; un System I/O dominant peut indiquer des problèmes de dimensionnement des redo logs.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment réduire les attentes I/O ?</p><p class="gp">Trois leviers principaux : 1) Optimiser le SQL — créer les index manquants, éviter les full table scans inutiles, mettre à jour les statistiques avec DBMS_STATS. 2) Augmenter le buffer cache — ALTER SYSTEM SET db_cache_size = 2G SCOPE=BOTH; viser un hit ratio &gt; 95% (vérifiable dans V$SYSSTAT). 3) Améliorer le stockage — SSD/NVMe pour les datafiles, séparer redo logs et datafiles sur des disques différents. Objectif standard Oracle : latence I/O &lt; 10ms pour OLTP.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Qu'est-ce que la contention et comment la résoudre ?</p><p class="gp">La contention (classe Concurrency dans V$SYSTEM_EVENT) survient quand plusieurs sessions accèdent simultanément à la même ressource : latches (structures mémoire SGA), mutex, enqueues (verrous ligne/table). Solutions : réduire la durée des transactions (COMMITs plus fréquents), éviter les LOCK TABLE explicites, partitionner les tables chaudes, et augmenter shared_pool_size si les latches 'shared pool' sont élevés. Identifiez les sessions bloquantes avec : SELECT blocking_session FROM v$session WHERE blocking_session IS NOT NULL.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Les événements d'attente sont-ils liés à la performance applicative ?</p><p class="gp">Directement. Une application mal optimisée (requêtes sans index, transactions longues, connexions non fermées, curseurs non libérés) génère nettement plus d'attentes. L'optimisation applicative est souvent le levier le plus efficace : ajouter un index sur une requête fréquente peut réduire les db file sequential read de 90%. Vérifiez les requêtes les plus consommatrices avec : SELECT sql_id, disk_reads, elapsed_time FROM v$sql ORDER BY elapsed_time DESC.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Comment établir une baseline de référence ?</p><p class="gp">Capturez les métriques V$SYSTEM_EVENT pendant une semaine normale (pas de batch exceptionnel, charge utilisateur typique). Notez : le top 10 des événements d'attente et leur temps moyen, le ratio Wait Time / DB Time, la latence I/O moyenne, et le nombre de sessions en attente aux heures de pointe. Puis comparez régulièrement avec ces valeurs de référence. Une augmentation de 3x ou plus d'un événement d'attente par rapport à la baseline justifie une investigation.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Quand faut-il s'inquiéter d'un événement d'attente ?</p><p class="gp">Trois situations justifient une action immédiate : 1) Un événement d'attente représente plus de 30% du DB Time avec une latence élevée (&gt; 10ms). 2) Le temps moyen d'un événement augmente soudainement (3x ou plus par rapport à la baseline). 3) Des sessions utilisateurs sont bloquées depuis plus de 5 minutes (seconds_in_wait &gt; 300 dans V$SESSION). oradbmon détecte et signale automatiquement ces situations via le score de santé et les recommandations de l'onglet Analyse.</p></div></div></div>`,
  },
  locks: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">Verrou (Lock)</p><p class="gterm-d">Mécanisme Oracle de contrôle de concurrence protégeant l'intégrité des données. Oracle utilise le verrouillage au niveau ligne (row-level locking) par défaut — seules les lignes modifiées sont verrouillées. Posé automatiquement par les DML (INSERT, UPDATE, DELETE, SELECT FOR UPDATE) et libéré au COMMIT ou ROLLBACK.</p></div><div class="gterm-card"><p class="gterm-t">V$LOCK</p><p class="gterm-d">Vue système dynamique listant tous les verrous actifs de l'instance. Colonnes clés : TYPE (TX, TM…), LMODE (mode détenu), REQUEST (mode demandé), BLOCK (1 si bloquant), CTIME (durée en secondes). Un verrou avec BLOCK=1 indique qu'une autre session est en attente.</p></div><div class="gterm-card"><p class="gterm-t">V$SESSION</p><p class="gterm-d">Vue système des sessions connectées à l'instance. Colonnes essentielles pour les verrous : BLOCKING_SESSION (SID de la session bloquante, Oracle 10g+), WAIT_EVENT (ex : enq: TX - row lock contention), LAST_CALL_ET (secondes depuis la dernière activité).</p></div><div class="gterm-card"><p class="gterm-t">TX (Transaction Lock)</p><p class="gterm-d">Verrou de transaction posé en mode Exclusive sur chaque ligne modifiée par INSERT, UPDATE, DELETE. Le plus fréquent dans Oracle — représente typiquement 80-90% des verrous actifs. Libéré uniquement au COMMIT ou ROLLBACK.</p></div><div class="gterm-card"><p class="gterm-t">TM (Table Lock)</p><p class="gterm-d">Verrou au niveau table posé automatiquement par Oracle pour protéger la structure. Les DML acquièrent le mode Row-X (mode 3), les DDL le mode Exclusive (mode 6). Un ALTER TABLE en mode Exclusive bloque toutes les sessions DML sur cette table.</p></div><div class="gterm-card"><p class="gterm-t">Deadlock (ORA-00060)</p><p class="gterm-d">Blocage mutuel entre 2+ sessions détecté par Oracle en moins de 3 secondes. Oracle annule le statement (pas la transaction) d'une des sessions et génère un fichier trace dans ADR. Le compteur cumulé est visible dans V$SYSSTAT (statistic 'enqueue deadlocks').</p></div><div class="gterm-card"><p class="gterm-t">Blocking Session</p><p class="gterm-d">Session détenant un verrou qui empêche d'autres sessions de progresser. Identifiable via V$SESSION.BLOCKING_SESSION (Oracle 10g+). La session racine d'une chaîne est celle dont BLOCKING_SESSION est NULL alors qu'elle bloque d'autres sessions.</p></div><div class="gterm-card"><p class="gterm-t">KILL SESSION</p><p class="gterm-d">Commande ALTER SYSTEM KILL SESSION 'sid,serial#' [IMMEDIATE] pour terminer une session. PMON nettoie les ressources et effectue un ROLLBACK automatique de la transaction en cours. Nécessite le privilège ALTER SYSTEM.</p></div><div class="gterm-card"><p class="gterm-t">Enqueue</p><p class="gterm-d">Mécanisme de verrouillage Oracle implémenté comme une file d'attente FIFO dans la SGA. Les attentes enqueue apparaissent dans V$SESSION comme 'enq: XX - description' (ex : enq: TX - row lock contention). Géré par le paramètre DML_LOCKS.</p></div><div class="gterm-card"><p class="gterm-t">V$SYSSTAT</p><p class="gterm-d">Vue système cumulant les statistiques de l'instance depuis le dernier démarrage. Pour les verrous : 'enqueue deadlocks' (total deadlocks), 'enqueue waits' (attentes de verrous), 'enqueue timeouts' (expirations). Non réinitialisable sans redémarrage.</p></div><div class="gterm-card"><p class="gterm-t">Contention</p><p class="gterm-d">Situation où plusieurs sessions se disputent l'accès simultané à la même ressource (ligne, table, latch). Mesurable via V$SEGMENT_STATISTICS (row lock waits par table) et V$LOCK (sessions avec BLOCK=1). Augmente avec le nombre de sessions concurrentes.</p></div><div class="gterm-card"><p class="gterm-t">Row Lock Waits</p><p class="gterm-d">Statistique par segment dans V$SEGMENT_STATISTICS (statistic_name = 'row lock waits'). Compteur cumulé indiquant combien de fois des sessions ont attendu un verrou de ligne sur une table spécifique. Permet d'identifier les tables « chaudes » pour envisager le partitionnement.</p></div></div>`,
    what: `<p class="gp">Un verrou Oracle est un mécanisme automatique qui protège l'intégrité des données lors d'accès concurrents. Quand vous modifiez une ligne (UPDATE), Oracle pose un verrou TX sur cette ligne jusqu'au COMMIT ou ROLLBACK. C'est le mécanisme fondamental de contrôle de concurrence dans Oracle.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Analogie : Le cadenas sur le casier</h5><p class="gp">Imaginez un casier partagé dans une entreprise. Quand un employé l'utilise, il met un cadenas — personne d'autre ne peut y accéder. En Oracle, c'est pareil : quand une session modifie une ligne (UPDATE), elle pose un verrou TX. Les autres sessions qui veulent modifier la même ligne doivent attendre le COMMIT = la libération du cadenas.</p></div><div class="ginfo green"><h5 class="gh5">Analogie : La file d'attente au guichet</h5><p class="gp">Quand plusieurs personnes veulent le même guichet, elles font la queue. En Oracle, les sessions en attente d'un verrou sont gérées par un mécanisme d'enqueue (file FIFO). Le wait event associé est « enq: TX - row lock contention ». Le temps passé dans la file = le seconds_in_wait dans V$SESSION.</p></div><div class="ginfo amber"><h5 class="gh5">Analogie : Le feu rouge au carrefour</h5><p class="gp">Comme un feu rouge régule la circulation, Oracle régule les accès concurrents avec différents niveaux de verrous. Un feu vert (pas de blocage) = fonctionnement normal. Un feu rouge prolongé (session bloquante &gt; 30 min) = embouteillage. Un accident (deadlock) = Oracle intervient automatiquement en annulant une des transactions.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Impact sur les transactions</h5><p class="gp">Les verrous bloquants consomment des ressources sans produire de travail utile. Une session bloquée depuis 30 minutes empêche toutes les transactions concurrentes sur les mêmes lignes, créant un effet d'accumulation.</p><ul class="glist"><li>• Transactions en attente indéfinie (timeout applicatif possible)</li><li>• Chaînes de blocage en cascade : A bloque B qui bloque C</li><li>• Accumulation de segments d'undo (rollback) non libérés</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact utilisateur</h5><p class="gp">Les utilisateurs subissent directement les verrous : écrans qui « gèlent », transactions qui expirent, erreurs ORA-02049 (timeout). En production, chaque seconde de blocage peut impacter des centaines d'utilisateurs simultanément sur les tables métier critiques.</p></div><div class="ginfo yellow"><h5 class="gh5">Effet cascade et deadlocks</h5><p class="gp">Un verrou non résolu peut déclencher un effet domino : la session bloquée retient elle-même des verrous sur d'autres tables, bloquant d'autres sessions. Les deadlocks (ORA-00060) surviennent quand deux sessions se bloquent mutuellement — Oracle annule le statement d'une des deux, mais le problème applicatif sous-jacent persiste.</p></div>`,
    architecture: `<p class="gp">Oracle utilise différents niveaux de verrouillage pour garantir la cohérence des données :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌──────────────────────────────────────┐
│         Types de Verrous Oracle       │
├──────────────────────────────────────┤
│  TX — Transaction (Row Lock)         │ ← Le plus fréquent
│  TM — Table Lock (DDL)               │ ← ALTER, DROP
│  UL — User Lock (DBMS_LOCK)          │ ← Applicatif
│  KT — Verrou interne Oracle          │ ← Oracle interne
│  CF — Control File                   │ ← Métadonnées
│  TS — Tablespace                     │ ← Espace
│  DX — Distributed (2-Phase Commit)   │ ← DBLink
└──────────────────────────────────────┘

Chaîne de blocage type :
  Session A (SID 42) ──[TX Lock]──→ Session B (SID 87) ──[attente]
       │                                    │
   Détient le verrou               Bloquée (wait_event)
   sur la ligne                     = enq: TX - row lock
                                      contention</pre></div></div></div><div><h5 class="gh5 c-indigo">Vues Système Principales</h5><ul class="glist"><li><strong>V$LOCK</strong> — Tous les verrous actifs avec type, mode et statut de blocage</li><li><strong>V$SESSION</strong> — Sessions connectées avec blocking_session et wait_event</li><li><strong>V$SYSSTAT</strong> — Compteur cumulé de deadlocks depuis le démarrage</li><li><strong>V$LOCKED_OBJECT</strong> — Objets actuellement verrouillés avec SID et mode</li></ul></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Toujours COMMIT rapidement</strong><p class="gp">Ne laissez pas de transactions ouvertes inutilement. Chaque seconde sans COMMIT retient un verrou TX qui peut bloquer d'autres sessions. Règle : COMMIT dès que la logique métier le permet.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Accéder aux tables dans le même ordre</strong><p class="gp">Cause n°1 des deadlocks : deux sessions accèdent aux tables A et B dans un ordre différent. Adoptez une convention (alphabétique) dans toutes les transactions pour éliminer ce risque.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Utiliser SELECT FOR UPDATE NOWAIT</strong><p class="gp">Échoue immédiatement (ORA-00054) si la ligne est déjà verrouillée, au lieu d'attendre indéfiniment. Permet à l'application de réagir intelligemment au lieu de rester bloquée.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Éviter les DDL pendant les heures de pointe</strong><p class="gp">Les ALTER TABLE, CREATE INDEX posent des verrous TM exclusifs qui bloquent TOUTES les sessions sur la table. Planifiez les DDL en fenêtre de maintenance (nuit, week-end).</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Surveiller les sessions longues (&gt; 1h)</strong><p class="gp">Une session active depuis plus d'une heure peut indiquer un oubli de COMMIT ou une transaction abandonnée. Vérifiez le programme et le SQL en cours via V$SESSION.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Configurer les timeouts applicatifs</strong><p class="gp">Utilisez LOCK_TIMEOUT ou les timeouts JDBC/OCI pour éviter que les sessions attendent indéfiniment. Un timeout de 30-60 secondes est recommandé pour les applications interactives.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Documenter les sessions longues légitimes</strong><p class="gp">Les ETL, jobs batch et moteurs applicatifs peuvent légitimement durer des heures. Documentez-les pour distinguer les sessions normales des sessions problématiques lors du diagnostic.</p></div></li></ul>`,
    commands: `<div class="sql-block"><h5 class="sql-h5">Voir tous les verrous actifs</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT s.sid, s.serial#, s.username, s.program,
       l.type, l.lmode, l.request, l.block
FROM v$lock l
JOIN v$session s ON l.sid = s.sid
WHERE l.type NOT IN (&#x27;AE&#x27;,&#x27;PS&#x27;)
ORDER BY l.block DESC, l.type;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Identifier les sessions bloquantes</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT blocker.sid AS blocking_sid,
       blocker.serial# AS blocking_serial,
       blocker.username AS blocking_user,
       blocker.program AS blocking_program,
       waiter.sid AS waiting_sid,
       waiter.username AS waiting_user,
       waiter.event AS wait_event,
       ROUND(waiter.wait_time_micro/1000000/60,1) AS wait_min
FROM v$session blocker, v$session waiter
WHERE blocker.sid = waiter.blocking_session
ORDER BY wait_min DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Compteur de deadlocks (depuis démarrage)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT value AS total_deadlocks
FROM v$sysstat
WHERE name = &#x27;enqueue deadlocks&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Tables avec le plus de contention</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT * FROM (
    SELECT owner, object_name, statistic_name, value
    FROM v$segment_statistics
    WHERE statistic_name = &#x27;row lock waits&#x27;
      AND value &gt; 0
    ORDER BY value DESC
) WHERE ROWNUM &lt;= 10;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Terminer une session bloquante</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- ATTENTION : ROLLBACK automatique de la transaction
-- Vérifiez que la session est bien inactive avant de procéder
ALTER SYSTEM KILL SESSION &#x27;&lt;sid&gt;,&lt;serial#&gt;&#x27; IMMEDIATE;</pre></div></div>`,
    strategies: `<div class="gcard teal"><h4 class="gh4">PME / Petites Bases (&lt; 100 GB)</h4><p class="gp note">10-50 utilisateurs, croissance modérée</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• Surveiller les sessions bloquantes 2x/jour (matin et après-midi)</li><li>• Configurer un timeout applicatif de 60 secondes</li><li>• Planifier les DDL (ALTER TABLE) le soir après 19h</li><li>• Former les développeurs au COMMIT explicite</li><li>• Documenter les batchs ETL avec durée estimée</li></ul><div class="sql-block"><h5 class="sql-h5">-- Diagnostic rapide quotidien</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(*) AS blocking_count
FROM v$session
WHERE blocking_session IS NOT NULL;
-- Si &gt; 0 : investiguer avec l&#x27;onglet Chaînes de blocage</pre></div></div></div><div class="gcard blue"><h4 class="gh4">Enterprise / Grandes Bases (&gt; 500 GB)</h4><p class="gp note">100+ utilisateurs, charge élevée, éventuellement RAC</p><p class="gp strong c-blue">Configuration recommandée :</p><ul class="glist"><li>• Surveillance continue avec oradbmon (refresh 30s)</li><li>• Seuil d'alerte : session bloquante &gt; 5 min = investigation</li><li>• Procédure d'escalade : DBA → Chef de projet → Direction</li><li>• Partitionner les tables chaudes pour réduire la contention</li><li>• Utiliser Online DDL (ALTER TABLE ... ONLINE) quand possible</li><li>• Analyse mensuelle des V$SEGMENT_STATISTICS (row lock waits)</li></ul><div class="sql-block"><h5 class="sql-h5">-- Analyse de contention par table</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT * FROM (
    SELECT owner, object_name,
       SUM(CASE WHEN statistic_name=&#x27;row lock waits&#x27; THEN value END) AS lock_waits,
       SUM(CASE WHEN statistic_name=&#x27;ITL waits&#x27; THEN value END) AS itl_waits
    FROM v$segment_statistics
    WHERE statistic_name IN (&#x27;row lock waits&#x27;,&#x27;ITL waits&#x27;)
      AND value &gt; 0
    GROUP BY owner, object_name
    ORDER BY lock_waits DESC NULLS LAST
) WHERE ROWNUM &lt;= 10;</pre></div></div></div>`,
    emergency: `<div class="gcard red"><h5 class="gh5 c-red"> Blocage massif (&gt; 10 sessions bloquées)</h5><p class="gp">Impact critique sur les utilisateurs. Identifier immédiatement la session racine (SID sans blocking_session). Si inactive &gt; 30 min, KILL SESSION. Escalader au DBA senior.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Trouver la session racine du blocage
SELECT sid, serial#, username, program, sql_id,
       last_call_et/60 AS idle_minutes
FROM v$session
WHERE sid IN (SELECT DISTINCT blocking_session FROM v$session WHERE blocking_session IS NOT NULL)
  AND blocking_session IS NULL;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> Deadlock récurrent (&gt; 2/jour)</h5><p class="gp">Symptôme d'un problème applicatif. Analyser les tables impliquées via V$SEGMENT_STATISTICS. Revoir l'ordre d'accès aux tables dans le code applicatif.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les tables avec deadlocks fréquents
SELECT owner, object_name, value AS row_lock_waits
FROM v$segment_statistics
WHERE statistic_name = &#x27;row lock waits&#x27; AND value &gt; 100
ORDER BY value DESC;</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> Application bloquée par DDL</h5><p class="gp">Un ALTER TABLE bloque toutes les sessions sur cette table via un verrou TM exclusif. Vérifier si le DDL est toujours actif. Planifier les DDL hors heures de pointe.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les DDL bloquants
SELECT s.sid, s.serial#, s.username, s.sql_id,
       q.sql_text
FROM v$session s
JOIN v$sql q ON s.sql_id = q.sql_id
WHERE q.sql_text LIKE &#x27;ALTER%&#x27; OR q.sql_text LIKE &#x27;CREATE%&#x27;;</pre></div></div></div><div class="gcard purple"><h5 class="gh5 c-purple"> Session fantôme (pas de SQL, verrou actif)</h5><p class="gp">Session avec verrou TX mais aucun SQL actif = probablement un oubli de COMMIT. KILL SESSION après confirmation que l'utilisateur n'est pas actif.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Détecter les sessions fantômes
SELECT s.sid, s.serial#, s.username, s.program,
       s.last_call_et/60 AS idle_min, s.status
FROM v$session s
JOIN v$lock l ON s.sid = l.sid
WHERE l.type = &#x27;TX&#x27; AND l.block = 1
  AND s.status = &#x27;INACTIVE&#x27;;</pre></div></div></div><div class="mt3">oradbmon détecte automatiquement ces scénarios et les signale dans l'onglet Vue d'ensemble avec le score de santé adapté.</div>`,
    decision_tree: `<p class="gp">Suivez cet arbre pour diagnostiquer rapidement un problème de verrou :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>Score Verrous &lt; 80% ?
│
├── Sessions bloquantes détectées ?
│   ├── OUI → Durée &gt; 30 min ?
│   │   ├── OUI → Session inactive (pas de SQL) ?
│   │   │   ├── OUI → KILL SESSION (oubli COMMIT probable)
│   │   │   └── NON → Contacter l&#x27;utilisateur, attendre
│   │   └── NON → Surveiller, rafraîchir dans 5 min
│   └── NON → Deadlocks détectés ?
│       ├── OUI → Fréquence &gt; 2/jour ?
│       │   ├── OUI → Analyser le code applicatif
│       │   └── NON → Surveiller, vérifier tendance
│       └── NON → Sessions longues &gt; 8h ?
│           ├── OUI → Vérifier si légitime (ETL, batch)
│           └── NON → Système sain</pre></div></div></div><div><div><h5 class="gh5 c-red">Chemin Blocage</h5><p class="gp">Session racine → KILL si inactive</p></div><div><h5 class="gh5 c-orange">Chemin Deadlock</h5><p class="gp">Revoir l'ordre d'accès aux tables</p></div><div><h5 class="gh5 c-yellow">Chemin Sessions</h5><p class="gp">Vérifier légitimité des sessions longues</p></div></div>`,
    sql_verification: `<div data-slot="alert" role="alert"><div data-slot="alert-description">Ces requêtes permettent de vérifier indépendamment les données affichées par oradbmon. Exécutez-les dans SQL*Plus ou SQL Developer.</div></div><div class="sql-block"><h5 class="sql-h5">Nombre total de verrous actifs</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(*) AS total_locks
FROM v$lock
WHERE type NOT IN (&#x27;MR&#x27;,&#x27;AE&#x27;,&#x27;RT&#x27;);</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sessions bloquantes actives</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(DISTINCT blocking_session) AS blocking_sessions
FROM v$session
WHERE blocking_session IS NOT NULL;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sessions longues (> 1h)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT sid, username, program,
       ROUND(last_call_et/3600,1) AS hours
FROM v$session
WHERE status = &#x27;ACTIVE&#x27;
  AND last_call_et &gt; 3600
ORDER BY last_call_et DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Compteur de deadlocks</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT value AS total_deadlocks,
       (SELECT ROUND((SYSDATE - startup_time) * 24, 1) FROM v$instance) AS uptime_hours
FROM v$sysstat
WHERE name = &#x27;enqueue deadlocks&#x27;;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir la gestion des verrous de votre base Oracle en bonne santé. Suivez-la régulièrement pour anticiper les problèmes de contention.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier qu'il n'y a pas de sessions bloquantes actives</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Contrôler le compteur de deadlocks (V$SYSSTAT) — stable ou en hausse ?</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier les sessions longues (&gt; 8h) dans l'onglet Sessions</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Consulter le score de santé des verrous dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Vérifier qu'aucun DDL n'est en cours pendant les heures de pointe</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser les tendances du score de santé des verrous sur la semaine</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Identifier les tables avec le plus de contention (row lock waits)</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Vérifier les heures de pointe des blocages (pattern récurrent ?)</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Revoir les sessions longues récurrentes et leur légitimité</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">S'assurer que les batchs/ETL font des COMMIT réguliers</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Exporter un rapport des verrous pour archivage et suivi</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Analyser la tendance des deadlocks sur le mois (V$SYSSTAT vs uptime)</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Revoir les tables les plus verrouillées et envisager le partitionnement</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Vérifier les paramètres Oracle liés aux verrous (DML_LOCKS, DDL_LOCK_TIMEOUT)</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Analyser les patterns de contention applicatif (ordre d'accès aux tables)</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Comparer les métriques de verrous avec le mois précédent</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Mettre à jour la documentation des sessions longues légitimes</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Planifier les améliorations identifiées (index, partitionnement, timeouts)</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Un verrou TX qui dure &gt; 30 min sur une session inactive est presque toujours un oubli de COMMIT</li><li>Les deadlocks récurrents signalent un problème de design applicatif, pas un problème Oracle</li><li>Toujours contacter l'utilisateur avant un KILL SESSION — sauf urgence absolue</li><li>Maintenez un registre des KILL SESSION effectués avec motif et impact</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>oradbmon surveille en continu les verrous et calcule automatiquement le score de santé. Les sessions bloquantes et les deadlocks sont détectés et signalés, vous permettant de vous concentrer sur la résolution plutôt que sur la détection.</p></div></div></div></div>`,
    faq: `<div class="sy3"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Dois-je m'inquiéter de 9 verrous actifs ?</p><p class="gp">Non. Les verrous sont normaux en Oracle — chaque UPDATE/DELETE pose un verrou TX. Ce qui compte, c'est le nombre de sessions bloquantes (block=1 dans V$LOCK). 9 verrous non-bloquants sont parfaitement sains.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Pourquoi le score est 100% avec des sessions longues ?</p><p class="gp">Le score de santé mesure la contention active : sessions bloquantes (40 pts), sessions en attente (30 pts) et deadlocks (30 pts). Les sessions longues sont un indicateur de surveillance distinct qui apparaît dans l'onglet dédié mais n'impacte pas le score.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Que signifient TX, TM, UL dans la distribution ?</p><p class="gp">TX = Transaction Lock (verrou de ligne, le plus fréquent lors d'UPDATE/DELETE), TM = Table Lock (posé lors d'opérations DDL comme ALTER TABLE, DROP), UL = User Lock (verrou applicatif créé via le package DBMS_LOCK). Les types TX sont normaux ; les TM en heures de pointe méritent une investigation.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Quand dois-je faire un KILL SESSION ?</p><p class="gp">Uniquement quand une session bloquante est inactive (pas de SQL en cours) depuis plus de 30 minutes ET impacte d'autres utilisateurs. Toujours contacter l'utilisateur avant si possible. Le KILL provoque un ROLLBACK automatique de la transaction non committée.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">oradbmon modifie-t-il la base ?</p><p class="gp">Non. oradbmon est 100% lecture seule — il utilise uniquement des SELECT sur les vues V$. Les commandes KILL SESSION sont affichées pour que vous les copiiez et les exécutiez manuellement. Aucune action destructive n'est jamais exécutée automatiquement.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment réduire les deadlocks ?</p><p class="gp">La cause n°1 est l'accès aux tables dans un ordre différent entre les transactions. Solution : adopter une convention d'ordre (alphabétique) dans tout le code applicatif. Autres leviers : transactions courtes avec COMMIT fréquents, utiliser SELECT FOR UPDATE NOWAIT, et éviter les LOCK TABLE explicites.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Les sessions longues sont-elles toujours un problème ?</p><p class="gp">Non. Les ETL (chargement de données), moteurs de recherche (indexation), et services applicatifs (serveurs d'application) peuvent légitimement durer des heures. Vérifiez le programme (V$SESSION.program) pour distinguer les sessions normales des sessions problématiques.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Faut-il une licence Oracle spéciale pour cet écran ?</p><p class="gp">Non. oradbmon utilise uniquement les vues V$ standard (V$LOCK, V$SESSION, V$SYSSTAT, V$LOCKED_OBJECT) disponibles dans toutes les éditions Oracle. Aucune licence Diagnostics Pack ou Tuning Pack n'est requise.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre verrou bloquant et verrou actif ?</p><p class="gp">Un verrou actif est simplement un verrou posé sur une ressource (normal). Un verrou bloquant est un verrou actif qui empêche une autre session de progresser (block=1 dans V$LOCK). C'est la différence entre « j'utilise la ressource » et « j'utilise la ressource ET quelqu'un d'autre attend après moi ».</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment fonctionne le score de santé des verrous ?</p><p class="gp">Le score est calculé sur 100 points : Sessions bloquantes (40 pts — 0 session = 40/40, &gt;10 = 0/40), Sessions en attente (30 pts — basé sur le nombre de sessions attendant un verrou), Deadlocks (30 pts — normalisé par jour d'uptime, 0/jour = 30/30). Un score ≥ 80% indique une situation saine. Consultez l'onglet Analyse pour les recommandations détaillées.</p></div></div></div>`,
  },
  jobs: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">DBA_SCHEDULER_JOBS</p><p class="gterm-d">Vue système Oracle listant tous les jobs du Scheduler. Contient le nom, propriétaire, type (PL/SQL, procédure, chaîne), état (SCHEDULED, RUNNING, BROKEN), et la récurrence (repeat_interval). Source principale de oradbmon pour le domaine Jobs.</p></div><div class="gterm-card"><p class="gterm-t">DBMS_SCHEDULER</p><p class="gterm-d">Package PL/SQL Oracle pour créer, gérer et planifier les jobs. Remplace l'ancien DBMS_JOB depuis Oracle 10g. Supporte les chaînes, fenêtres de maintenance, classes de jobs et notifications par événement.</p></div><div class="gterm-card"><p class="gterm-t">REPEAT_INTERVAL</p><p class="gterm-d">Expression de récurrence Oracle définissant la fréquence d'exécution. Format calendaire : FREQ=DAILY;BYHOUR=2;BYMINUTE=0 (chaque jour à 2h00). Peut aussi être une expression PL/SQL : TRUNC(SYSDATE+1) pour le lendemain minuit.</p></div><div class="gterm-card"><p class="gterm-t">JOB CLASS</p><p class="gterm-d">Catégorie de regroupement des jobs Oracle. Chaque classe est liée à un Resource Manager Consumer Group pour contrôler les ressources CPU/I/O allouées. La classe par défaut est DEFAULT_JOB_CLASS.</p></div><div class="gterm-card"><p class="gterm-t">ÉTAT DU JOB</p><p class="gterm-d">SCHEDULED = en attente de la prochaine exécution. RUNNING = en cours d'exécution. COMPLETED = terminé (non récurrent). BROKEN = désactivé après trop d'échecs. FAILED = dernière exécution en erreur. DISABLED = désactivé manuellement.</p></div><div class="gterm-card"><p class="gterm-t">DBA_SCHEDULER_JOB_RUN_DETAILS</p><p class="gterm-d">Vue d'historique des exécutions passées. Contient la date, durée, statut (SUCCEEDED/FAILED), et le message d'erreur le cas échéant. oradbmon interroge les 7 derniers jours pour le taux de succès.</p></div><div class="gterm-card"><p class="gterm-t">JOB_QUEUE_PROCESSES</p><p class="gterm-d">Paramètre Oracle définissant le nombre maximum de processus pouvant exécuter des jobs simultanément. Valeur 0 = aucun job ne s'exécute. Recommandation : 4-10 pour la plupart des bases, ajuster selon la charge.</p></div><div class="gterm-card"><p class="gterm-t">CHAÎNE (CHAIN)</p><p class="gterm-d">Séquence ordonnée d'étapes (steps) exécutées par le Scheduler. Chaque étape peut être un programme, un sous-job ou un événement. Les règles (rules) définissent les transitions : succès → étape suivante, échec → branche alternative.</p></div><div class="gterm-card"><p class="gterm-t">FENÊTRE (WINDOW)</p><p class="gterm-d">Période temporelle définie pour l'exécution des jobs (ex: fenêtre nocturne 22h-6h). Permet de réserver des ressources et éviter la contention avec les utilisateurs. Liée aux Window Groups et Resource Plans.</p></div><div class="gterm-card"><p class="gterm-t">BROKEN (CASSÉ)</p><p class="gterm-d">État critique : le job a échoué trop de fois consécutives (défaut : 6 échecs). Oracle le désactive automatiquement. Nécessite une intervention manuelle : corriger la cause puis DBMS_SCHEDULER.ENABLE('job_name').</p></div><div class="gterm-card"><p class="gterm-t">EN RETARD (OVERDUE)</p><p class="gterm-d">Job dont la prochaine exécution prévue (NEXT_RUN_DATE) est dépassée. Peut indiquer que JOB_QUEUE_PROCESSES est à 0, que le Scheduler est surchargé, ou que le job précédent dans la chaîne bloque. Pénalité score : 5-15 points.</p></div><div class="gterm-card"><p class="gterm-t">TAUX DE SUCCÈS</p><p class="gterm-d">Pourcentage d'exécutions réussies sur les 7 derniers jours (SUCCEEDED / total × 100). Seuils oradbmon : ≥ 95% = excellent, ≥ 80% = correct, &lt; 80% = problématique. Calculé depuis DBA_SCHEDULER_JOB_RUN_DETAILS.</p></div></div>`,
    what: `<div class="sy3"><div class="ginfo blue"><h5 class="gh5">Analogie : Le réveil programmé</h5><p class="gp">Un job Oracle est comme un réveil qui déclenche automatiquement une tâche à une heure précise. Par exemple, chaque nuit à 2h00, un job peut purger les logs anciens, recalculer les statistiques ou envoyer un rapport. Sans jobs, un DBA devrait lancer manuellement chaque opération de maintenance — ce qui est impossible sur des dizaines de bases.</p></div><div class="ginfo green"><h5 class="gh5">Le Scheduler Oracle : un orchestrateur complet</h5><p class="gp">Depuis Oracle 10g, le Scheduler (DBMS_SCHEDULER) remplace l'ancien DBMS_JOB. Il gère des programmes (le code à exécuter), des planifications (quand exécuter), des chaînes (séquences d'étapes), des fenêtres de maintenance (créneaux réservés) et des classes de jobs (priorités de ressources). C'est l'équivalent d'un cron Unix mais intégré à la base de données.</p></div><div class="ginfo amber"><h5 class="gh5">Types de jobs dans oradbmon</h5><p class="gp">oradbmon surveille les jobs applicatifs (créés par les utilisateurs) en filtrant les jobs système Oracle internes. On distingue : les blocs PL/SQL (code inline), les procédures stockées (appel de package), les exécutables externes (scripts OS), et les chaînes (workflows multi-étapes). Le score de santé évalue échecs, retards et planification.</p></div></div>`,
    why: `<div class="sy3"><div class="ginfo red"><h5 class="gh5">Impact sur la production</h5><p class="gp">Un job de sauvegarde en échec signifie une perte de données potentielle en cas de crash. Un job de purge défaillant entraîne un remplissage progressif des tablespaces jusqu'à l'arrêt de la base.</p><ul class="glist"><li>• Sauvegardes manquées = RPO non respecté (perte de données)</li><li>• Statistiques obsolètes = plans d'exécution SQL dégradés</li><li>• Purges manquées = tablespaces pleins = arrêt base</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact utilisateur et métier</h5><p class="gp">Les jobs applicatifs gèrent souvent des traitements métier critiques : génération de factures, intégration de données, calcul de tableaux de bord. Un job en retard ou échoué peut bloquer tout un processus métier en aval, avec des conséquences sur les délais clients et la conformité.</p></div><div class="ginfo yellow"><h5 class="gh5">Effet cascade et surcharge</h5><p class="gp">Un job bloqué peut empêcher les suivants de démarrer (chaînes). Plusieurs jobs en retard simultanés créent une accumulation qui déborde sur les heures de production. Si JOB_QUEUE_PROCESSES est insuffisant, les jobs s'empilent en file d'attente, amplifiant les retards.</p></div></div>`,
    architecture: `<div class="sy4"><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌─────────────────────────────────────────────────┐
│         ORACLE SCHEDULER (DBMS_SCHEDULER)         │
├─────────────────────────────────────────────────┤
│  PROGRAMME          │  PLANIFICATION            │
│  (quoi exécuter)     │  (quand exécuter)         │
│  • PL/SQL Block     │  • REPEAT_INTERVAL        │
│  • Stored Procedure │  • Calendrier FREQ=       │
│  • Executable       │  • Expression PL/SQL      │
│  • Chain (workflow) │  • Fenêtre (Window)       │
├─────────────────────────────────────────────────┤
│                     JOB                           │
│  Programme + Planification + Classe + Propriétaire │
├─────────────────────────────────────────────────┤
│  PROCESSUS D&#x27;EXÉCUTION                            │
│  JOB_QUEUE_PROCESSES = N (défaut: 4000)           │
│  • File d&#x27;attente si tous les slots occupés     │
│  • Chaque job = 1 session Oracle dédiée         │
├─────────────────────────────────────────────────┤
│  VUES DE MONITORING                                │
│  • DBA_SCHEDULER_JOBS → état actuel des jobs     │
│  • DBA_SCHEDULER_JOB_RUN_DETAILS → historique    │
│  • DBA_SCHEDULER_JOB_LOG → journal complet      │
│  • DBA_SCHEDULER_WINDOWS → fenêtres actives     │
└─────────────────────────────────────────────────┘</pre></div></div></div><div><h5 class="gh5">Vues Système Principales</h5><div><div><strong>DBA_SCHEDULER_JOBS</strong> — État actuel, propriétaire, type, récurrence</div><div><strong>DBA_SCHEDULER_JOB_RUN_DETAILS</strong> — Historique d'exécution avec durées et statuts</div><div><strong>DBA_SCHEDULER_JOB_LOG</strong> — Journal complet des opérations (create, drop, enable)</div><div><strong>DBA_SCHEDULER_WINDOWS</strong> — Fenêtres de maintenance définies</div></div></div></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Toujours planifier les jobs en heures creuses</strong><p class="gp">Évitez d'exécuter des jobs lourds (statistiques, purges, exports) pendant les heures de production. Préférez les créneaux nocturnes (22h-6h) ou les week-ends pour minimiser l'impact sur les utilisateurs.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Surveiller les jobs BROKEN quotidiennement</strong><p class="gp">Un job BROKEN signifie qu'Oracle l'a désactivé après plusieurs échecs consécutifs. Corrigez la cause racine (privilèges, espace, deadlock) puis réactivez avec DBMS_SCHEDULER.ENABLE. Ne jamais ignorer un job BROKEN.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Vérifier JOB_QUEUE_PROCESSES régulièrement</strong><p class="gp">Ce paramètre limite le nombre de jobs concurrents. S'il est à 0, AUCUN job ne s'exécute. Valeur recommandée : 4-10 pour petites bases, 20-50 pour les grandes. Vérifiez avec SHOW PARAMETER job_queue_processes.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Échelonner les démarrages pour éviter la contention</strong><p class="gp">Ne lancez pas tous les jobs à minuit pile. Décalez de 5-15 minutes entre chaque job pour éviter la surcharge I/O et la contention sur les tablespaces temporaires. Utilisez des minutes variées : 00:05, 00:20, 00:35, 01:00.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Configurer les notifications d'échec</strong><p class="gp">Utilisez DBMS_SCHEDULER.SET_ATTRIBUTE pour définir raise_events sur JOB_FAILED et JOB_BROKEN. Combinez avec un job de surveillance qui envoie un email ou écrit dans une table d'alertes. Ne découvrez jamais un échec le lendemain matin.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Documenter chaque job avec un commentaire</strong><p class="gp">Utilisez l'attribut COMMENTS de DBMS_SCHEDULER pour décrire le but du job, son propriétaire fonctionnel, et la date de création. Sans documentation, un job orphelin est impossible à diagnostiquer après le départ du créateur.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Purger l'historique d'exécution régulièrement</strong><p class="gp">DBA_SCHEDULER_JOB_RUN_DETAILS croît sans limite par défaut. Configurez la rétention avec DBMS_SCHEDULER.SET_SCHEDULER_ATTRIBUTE('log_history', 30) pour garder 30 jours. Un historique trop volumineux ralentit les requêtes de monitoring.</p></div></li></ul>`,
    commands: `<div class="sy4"><div class="sql-block"><h5 class="sql-h5">Lister tous les jobs applicatifs et leur état</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Jobs applicatifs avec état, propriétaire et prochaine exécution
SELECT job_name, owner, job_type, state, enabled,
       next_run_date, last_start_date, failure_count
FROM   dba_scheduler_jobs
WHERE  owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;ORACLE_OCM&#x27;,&#x27;EXFSYS&#x27;)
ORDER  BY next_run_date NULLS LAST;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Historique des échecs (7 derniers jours)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Échecs récents avec message d&#x27;erreur Oracle
SELECT job_name, owner, status, actual_start_date,
       run_duration, error#, additional_info
FROM   dba_scheduler_job_run_details
WHERE  status = &#x27;FAILED&#x27;
  AND  actual_start_date &gt; SYSDATE - 7
ORDER  BY actual_start_date DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Taux de succès par job (7 jours)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Ratio succès/total par job applicatif
SELECT job_name, owner,
       COUNT(*) AS total_runs,
       SUM(CASE WHEN status = &#x27;SUCCEEDED&#x27; THEN 1 ELSE 0 END) AS successes,
       ROUND(SUM(CASE WHEN status = &#x27;SUCCEEDED&#x27; THEN 1 ELSE 0 END) * 100.0
             / NULLIF(COUNT(*), 0), 1) AS success_pct
FROM   dba_scheduler_job_run_details
WHERE  actual_start_date &gt; SYSDATE - 7
GROUP  BY job_name, owner
ORDER  BY success_pct ASC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier JOB_QUEUE_PROCESSES</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Nombre de slots d&#x27;exécution disponibles
SHOW PARAMETER job_queue_processes;

-- Jobs en cours d&#x27;exécution actuellement
SELECT job_name, owner, session_id, running_instance
FROM   dba_scheduler_running_jobs;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Réactiver un job BROKEN</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Corriger la cause racine AVANT de réactiver
BEGIN
  DBMS_SCHEDULER.ENABLE(&#x27;SCHEMA.JOB_NAME&#x27;);
END;
/

-- Vérifier le nouvel état
SELECT job_name, state, enabled, next_run_date
FROM   dba_scheduler_jobs
WHERE  job_name = &#x27;JOB_NAME&#x27;;</pre></div></div></div>`,
    strategies: `<div class="sy4"><div><h5 class="gh5">PME / Petites Bases (&lt; 100 GB)</h5><ul class="glist"><li>• JOB_QUEUE_PROCESSES = 4 à 10 (suffisant pour &lt; 20 jobs)</li><li>• Fenêtre de maintenance unique : 22h-6h en semaine</li><li>• Statistiques auto via fenêtre WEEKNIGHT_WINDOW</li><li>• Purge historique : 15 jours suffisent</li><li>• Vérification hebdomadaire des jobs échoués</li></ul><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Configuration recommandée PME
ALTER SYSTEM SET job_queue_processes = 10 SCOPE=BOTH;

-- Rétention historique : 15 jours
BEGIN
  DBMS_SCHEDULER.SET_SCHEDULER_ATTRIBUTE(&#x27;log_history&#x27;, 15);
END;
/</pre></div></div></div><div><h5 class="gh5">Enterprise / Grandes Bases (&gt; 500 GB)</h5><ul class="glist"><li>• JOB_QUEUE_PROCESSES = 20 à 100 (selon concurrence)</li><li>• Classes de jobs avec Resource Manager pour isoler les priorités</li><li>• Chaînes (CHAIN) pour orchestrer les dépendances</li><li>• Fenêtres multiples : nocturne, week-end, horaires creux</li><li>• Monitoring proactif avec alertes automatiques</li><li>• Rétention historique : 30-60 jours pour l'analyse de tendances</li></ul><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Analyse de tendance des échecs par semaine
SELECT TRUNC(actual_start_date, &#x27;IW&#x27;) AS week,
       COUNT(*) AS total_runs,
       SUM(CASE WHEN status = &#x27;FAILED&#x27; THEN 1 ELSE 0 END) AS failures,
       ROUND(SUM(CASE WHEN status = &#x27;FAILED&#x27; THEN 1 ELSE 0 END) * 100.0
             / NULLIF(COUNT(*), 0), 1) AS failure_pct
FROM   dba_scheduler_job_run_details
WHERE  actual_start_date &gt; SYSDATE - 30
GROUP  BY TRUNC(actual_start_date, &#x27;IW&#x27;)
ORDER  BY week;</pre></div></div></div></div>`,
    emergency: `<div class="sy4"><div class="ginfo red"><h5 class="gh5">Job BROKEN critique (sauvegarde, purge)</h5><p class="gp">Un job de sauvegarde ou de purge BROKEN met la base en danger immédiat. Diagnostiquer et corriger en priorité absolue.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les jobs BROKEN et leur dernière erreur
SELECT j.job_name, j.owner, j.failure_count,
       r.status, r.error#, r.additional_info
FROM   dba_scheduler_jobs j
LEFT JOIN (
  SELECT job_name, owner, status, error#, additional_info,
         ROW_NUMBER() OVER (PARTITION BY job_name ORDER BY actual_start_date DESC) rn
  FROM   dba_scheduler_job_run_details
) r ON j.job_name = r.job_name AND r.rn = 1
WHERE  j.state = &#x27;BROKEN&#x27;;</pre></div></div></div><div class="ginfo orange"><h5 class="gh5">Accumulation de jobs en retard</h5><p class="gp">Plusieurs jobs dont la prochaine exécution est dépassée. Cause fréquente : JOB_QUEUE_PROCESSES à 0 ou Scheduler surchargé.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Jobs en retard avec délai accumulé
SELECT job_name, owner, state, enabled, next_run_date,
       ROUND((SYSDATE - next_run_date) * 24, 1) AS hours_overdue
FROM   dba_scheduler_jobs
WHERE  enabled = &#x27;TRUE&#x27;
  AND  state = &#x27;SCHEDULED&#x27;
  AND  next_run_date &lt; SYSDATE
ORDER  BY next_run_date;

-- Vérifier si le paramètre bloque l&#x27;exécution
SHOW PARAMETER job_queue_processes;</pre></div></div></div><div class="ginfo yellow"><h5 class="gh5">Job bloqué depuis des heures (RUNNING)</h5><p class="gp">Un job en état RUNNING depuis plus de 2x sa durée habituelle est probablement bloqué par un verrou ou une attente I/O.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Jobs en cours avec durée et session
SELECT r.job_name, r.owner, r.session_id,
       r.elapsed_time, r.running_instance,
       s.event AS wait_event, s.blocking_session
FROM   dba_scheduler_running_jobs r
LEFT JOIN v$session s ON r.session_id = s.sid
ORDER  BY r.elapsed_time DESC;</pre></div></div></div><div class="ginfo purple"><h5 class="gh5">Échecs récurrents sur le même job</h5><p class="gp">Un job qui échoue régulièrement a une cause systémique : privilège manquant, objet supprimé, espace insuffisant.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Pattern d&#x27;échecs récurrents par job
SELECT job_name, owner, error#,
       COUNT(*) AS failure_count,
       MIN(actual_start_date) AS first_failure,
       MAX(actual_start_date) AS last_failure
FROM   dba_scheduler_job_run_details
WHERE  status = &#x27;FAILED&#x27;
  AND  actual_start_date &gt; SYSDATE - 30
GROUP  BY job_name, owner, error#
HAVING COUNT(*) &gt;= 3
ORDER  BY failure_count DESC;</pre></div></div></div></div>`,
    decision_tree: `<div class="sy4"><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>Score Jobs &lt; 80% ?
│
├── Jobs BROKEN ou FAILED ?
│   ├── OUI → Vérifier DBA_SCHEDULER_JOB_RUN_DETAILS
│   │       ├── Erreur privilège → GRANT manquant
│   │       ├── Erreur espace    → Tablespace plein
│   │       ├── Erreur objet     → Table/procédure supprimée
│   │       └── Erreur timeout   → Verrou ou I/O lent
│   └── NON  → Passer aux jobs en retard
│
├── Jobs en RETARD (overdue) ?
│   ├── OUI → Vérifier JOB_QUEUE_PROCESSES
│   │       ├── = 0       → Aucun job ne peut s&#x27;exécuter !
│   │       ├── Trop bas  → Augmenter la valeur
│   │       └── Normal    → Vérifier les jobs RUNNING bloqués
│   └── NON  → Passer aux jobs désactivés
│
└── Jobs DISABLED ?
    ├── Intentionnel → Documenter la raison
    └── Oubli        → Réactiver avec DBMS_SCHEDULER.ENABLE</pre></div></div></div><div><div><h5 class="gh5 c-red">Chemin Échecs</h5><p class="gp">Analyser l'erreur Oracle dans RUN_DETAILS, corriger la cause racine, puis réactiver le job.</p></div><div><h5 class="gh5 c-orange">Chemin Retards</h5><p class="gp">Vérifier JOB_QUEUE_PROCESSES &gt; 0, libérer les jobs bloqués, échelonner les démarrages.</p></div><div><h5 class="gh5 c-yellow">Chemin Désactivés</h5><p class="gp">Identifier les jobs désactivés oubliés, documenter les désactivations intentionnelles.</p></div></div></div>`,
    sql_verification: `<div class="sy4"><div data-slot="alert" role="alert"><div data-slot="alert-description">Ces requêtes permettent de vérifier les données affichées par oradbmon directement dans SQL*Plus ou SQL Developer.</div></div><div class="sql-block"><h5 class="sql-h5">Nombre total de jobs applicatifs</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Doit correspondre au total affiché dans oradbmon
SELECT COUNT(*) AS total_jobs
FROM   dba_scheduler_jobs
WHERE  owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;ORACLE_OCM&#x27;,&#x27;EXFSYS&#x27;);</pre></div></div><div class="sql-block"><h5 class="sql-h5">Répartition par état</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Comptage par état pour vérifier les KPIs
SELECT state, enabled, COUNT(*) AS nb
FROM   dba_scheduler_jobs
WHERE  owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;ORACLE_OCM&#x27;,&#x27;EXFSYS&#x27;)
GROUP  BY state, enabled
ORDER  BY nb DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Taux de succès global (7 jours)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Calcul identique à oradbmon
SELECT COUNT(*) AS total,
       SUM(CASE WHEN status = &#x27;SUCCEEDED&#x27; THEN 1 ELSE 0 END) AS ok,
       ROUND(SUM(CASE WHEN status = &#x27;SUCCEEDED&#x27; THEN 1 ELSE 0 END)
             * 100.0 / NULLIF(COUNT(*), 0), 1) AS success_pct
FROM   dba_scheduler_job_run_details
WHERE  actual_start_date &gt; SYSDATE - 7;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Durée moyenne par job</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Comparer avec la colonne &quot;Durée moy.&quot; dans oradbmon
SELECT job_name, owner,
       COUNT(*) AS runs,
       TO_CHAR(NUMTODSINTERVAL(
         AVG(EXTRACT(HOUR FROM run_duration)*3600 +
             EXTRACT(MINUTE FROM run_duration)*60 +
             EXTRACT(SECOND FROM run_duration)), &#x27;SECOND&#x27;),
         &#x27;HH24:MI:SS&#x27;) AS avg_duration
FROM   dba_scheduler_job_run_details
WHERE  actual_start_date &gt; SYSDATE - 7
GROUP  BY job_name, owner
ORDER  BY avg_duration DESC;</pre></div></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir vos jobs Oracle en bonne santé. Suivez-la régulièrement pour prévenir les problèmes.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier qu'aucun job n'est en état BROKEN dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Confirmer que le score de santé des Jobs est ≥ 80%</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier qu'aucun job n'est en retard (overdue)</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Contrôler que les jobs nocturnes se sont terminés avec succès</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Vérifier que JOB_QUEUE_PROCESSES &gt; 0</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">Chaque lundi matin ou après un week-end</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser le taux de succès global des 7 derniers jours</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Vérifier les jobs avec durées anormalement longues</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Comparer les heures de pointe avec les fenêtres de maintenance</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Identifier les jobs échoués récurrents (même erreur)</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Vérifier la distribution des jobs par propriétaire</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Exporter le rapport PDF pour archivage</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">En début de mois, analyse approfondie</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Analyser les tendances d'échecs sur le mois (amélioration/dégradation)</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Vérifier les jobs désactivés oubliés et documenter la raison</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Auditer les jobs sans COMMENTS (documentation manquante)</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Vérifier la taille de l'historique et purger si nécessaire</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Comparer les performances des jobs avec le mois précédent</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Revoir la valeur de JOB_QUEUE_PROCESSES par rapport à la charge</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Planifier les modifications de jobs pour le mois suivant</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><div class="sy2"><div><span>Utilisez oradbmon pour détecter automatiquement les jobs en retard sans requête SQL manuelle</span></div><div><span>Configurez des chaînes (CHAIN) pour les traitements multi-étapes au lieu de jobs indépendants</span></div><div><span>Créez un job de surveillance qui vérifie les autres jobs et alerte en cas d'échec</span></div><div><span>Documentez chaque job avec COMMENTS pour faciliter la prise en main par un nouveau DBA</span></div></div></div></div></div>`,
    faq: `<div class="sy3"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Qu'est-ce qu'un job Oracle en termes simples ?</p><p class="gp">C'est une tâche automatique programmée dans la base de données. Comme un réveil qui déclenche une action à heure fixe : sauvegarde, nettoyage, calcul de statistiques. Sans jobs, un DBA devrait tout lancer manuellement.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Faut-il s'inquiéter d'un job FAILED ?</p><p class="gp">Un échec isolé peut être un aléa temporaire (verrou, espace temporairement plein). Mais un job qui échoue régulièrement ou un job de sauvegarde en échec nécessite une investigation immédiate. Consultez l'historique dans oradbmon.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Quelle différence entre BROKEN et DISABLED ?</p><p class="gp">BROKEN = Oracle a désactivé le job automatiquement après trop d'échecs (situation critique). DISABLED = un administrateur a désactivé le job manuellement (action volontaire). BROKEN nécessite une correction, DISABLED une justification documentée.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Comment lire le score de santé des Jobs ?</p><p class="gp">Le score est sur 100 points : Échecs (55 pts max) + Planification (45 pts max). ≥ 80% = Excellent, 60-79% = Bon, 40-59% = Attention, &lt; 40% = Critique. Les pénalités les plus lourdes viennent des jobs BROKEN et des échecs répétés.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Pourquoi mes jobs sont tous en retard (overdue) ?</p><p class="gp">Cause la plus fréquente : JOB_QUEUE_PROCESSES est à 0 (aucun job ne peut s'exécuter). Autres causes : Scheduler surchargé, job précédent bloqué dans une chaîne, ou instance redémarrée sans démarrer le Scheduler.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">oradbmon modifie-t-il mes jobs ?</p><p class="gp">Non, jamais. oradbmon fonctionne en lecture seule (SELECT uniquement). Il ne crée, modifie, désactive ni supprime aucun job. Les requêtes SQL de la section "Commandes" sont fournies à titre pédagogique pour une exécution manuelle par un DBA autorisé.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Que signifie REPEAT_INTERVAL ?</p><p class="gp">C'est l'expression de récurrence qui dit à Oracle quand relancer le job. Deux formats : calendaire (FREQ=DAILY;BYHOUR=2 = tous les jours à 2h) ou PL/SQL (TRUNC(SYSDATE+1) = demain minuit). oradbmon traduit ces expressions en langage humain dans la colonne "Récurrence".</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Dois-je m'inquiéter des jobs système Oracle ?</p><p class="gp">Non. oradbmon filtre automatiquement les jobs internes Oracle (SYS, SYSTEM, ORACLE_OCM, etc.) et n'affiche que les jobs applicatifs. Les jobs système sont gérés automatiquement par Oracle et ne nécessitent généralement pas d'intervention.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Comment améliorer le taux de succès ?</p><p class="gp">Identifiez les jobs les plus défaillants dans l'onglet Analyse, corrigez la cause racine de chaque échec (la requête SQL dans RUN_DETAILS donne le code erreur Oracle), et échelonnez les démarrages pour éviter la contention aux heures de pointe.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Faut-il une licence Oracle spéciale ?</p><p class="gp">Non. DBA_SCHEDULER_JOBS et DBA_SCHEDULER_JOB_RUN_DETAILS sont des vues standard disponibles dans toutes les éditions Oracle (y compris XE et Standard). Aucune option payante n'est requise. Seul le privilège SELECT ANY DICTIONARY ou le rôle SELECT_CATALOG_ROLE est nécessaire.</p></div></div></div>`,
  },
  files: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">SPFILE</p><p class="gterm-d">Server Parameter File. Fichier binaire contenant les paramètres de configuration de l'instance Oracle. Modifiable dynamiquement via ALTER SYSTEM SET ... SCOPE=BOTH sans redémarrage. Sauvegardé automatiquement par RMAN. Vérifiable via V$PARAMETER (name='spfile').</p></div><div class="gterm-card"><p class="gterm-t">PFILE</p><p class="gterm-d">Parameter File. Fichier texte (init.ora) contenant les paramètres d'initialisation. Nécessite un redémarrage pour les modifications. Utilisé principalement en mode maintenance ou quand le SPFILE est corrompu. Convertible via CREATE SPFILE FROM PFILE.</p></div><div class="gterm-card"><p class="gterm-t">Control File</p><p class="gterm-d">Fichier critique contenant les métadonnées de la base : structure, SCN, état des fichiers. Minimum 2 copies recommandées sur des disques distincts (multiplexage). Perte du dernier control file = base inutilisable. Visible dans V$CONTROLFILE.</p></div><div class="gterm-card"><p class="gterm-t">Datafile</p><p class="gterm-d">Fichier physique (.dbf) stockant les données des tablespaces. Peut être géré avec AUTOEXTEND pour croissance automatique. Un tablespace peut contenir plusieurs datafiles pour répartir la charge I/O. Visible dans DBA_DATA_FILES.</p></div><div class="gterm-card"><p class="gterm-t">Redo Log</p><p class="gterm-d">Fichiers circulaires enregistrant toutes les transactions. Essentiels pour la récupération en cas de crash (instance recovery). Minimum 3 groupes recommandés avec 2+ membres chacun (multiplexage). Gérés par le processus LGWR.</p></div><div class="gterm-card"><p class="gterm-t">Archive Log</p><p class="gterm-d">Copie des Redo Logs remplis. Nécessaire pour la récupération point-in-time (PITR). Mode ARCHIVELOG requis en production. Le processus ARCn gère l'archivage automatique vers la FRA ou LOG_ARCHIVE_DEST.</p></div><div class="gterm-card"><p class="gterm-t">Tempfile</p><p class="gterm-d">Fichier temporaire pour les opérations de tri, hash joins. Associé aux tablespaces TEMPORARY. Son contenu est volatile — non sauvegardé par RMAN. Dimensionné selon la charge des requêtes analytiques. Visible dans DBA_TEMP_FILES.</p></div><div class="gterm-card"><p class="gterm-t">Multiplexage</p><p class="gterm-d">Duplication des fichiers critiques (control files, redo logs) sur plusieurs disques pour la redondance. Oracle écrit simultanément dans toutes les copies. Protège contre les pannes disque — si un fichier est perdu, les copies restantes prennent le relais.</p></div><div class="gterm-card"><p class="gterm-t">AUTOEXTEND</p><p class="gterm-d">Option permettant l'extension automatique des datafiles quand le tablespace est plein. Configuré par ALTER DATABASE DATAFILE ... AUTOEXTEND ON NEXT ... MAXSIZE. Évite les erreurs ORA-01653 (unable to extend). MAXSIZE protège contre la saturation disque.</p></div><div class="gterm-card"><p class="gterm-t">MAXSIZE</p><p class="gterm-d">Taille maximale qu'un datafile peut atteindre avec AUTOEXTEND. Protection contre la saturation disque. Recommandation : 80% de l'espace disque disponible. MAXSIZE UNLIMITED est déconseillé en production car risque de remplir le disque entier.</p></div><div class="gterm-card"><p class="gterm-t">FRA</p><p class="gterm-d">Flash Recovery Area. Zone de stockage centralisée pour les fichiers de récupération (archivelogs, backups RMAN, flashback logs). Dimensionnée par DB_RECOVERY_FILE_DEST_SIZE. Alertes automatiques à 85% et 97%. Consultable via V$RECOVERY_FILE_DEST.</p></div><div class="gterm-card"><p class="gterm-t">SCN</p><p class="gterm-d">System Change Number. Numéro séquentiel unique identifiant chaque transaction Oracle. Utilisé pour la cohérence lecture (MVCC), la récupération RMAN et les flashback queries. Incrémenté à chaque COMMIT. Visible dans V$DATABASE (current_scn).</p></div></div>`,
    what: `<p class="gp">Les fichiers Oracle sont les fondations physiques de votre base de données. Ils stockent toutes les données, configurations et métadonnées nécessaires au fonctionnement de l'instance.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Fichiers de Configuration — SPFILE et Control Files</h5><p class="gp">Le SPFILE (Server Parameter File) contient tous les paramètres de l'instance, modifiables dynamiquement via ALTER SYSTEM. Les Control Files stockent les métadonnées critiques (structure, SCN, état des fichiers). Leur perte rend la base irrécupérable — le multiplexage sur 3 disques distincts est obligatoire.</p></div><div class="ginfo green"><h5 class="gh5">Fichiers de Journalisation — Redo Logs et Archive Logs</h5><p class="gp">Les Redo Logs enregistrent toutes les transactions en mode circulaire — essentiels pour la récupération en cas de crash. Les Archive Logs sont des copies des Redo remplis, nécessaires pour la récupération point-in-time (PITR). Minimum 3 groupes Redo avec 2+ membres chacun.</p></div><div class="ginfo amber"><h5 class="gh5">Fichiers de Données — Datafiles et Tempfiles</h5><p class="gp">Les Datafiles (.dbf) stockent les données des tablespaces (tables, index, LOBs). AUTOEXTEND avec MAXSIZE adapté évite les erreurs ORA-01653. Les Tempfiles sont dédiés aux opérations temporaires (tris, hash joins) — leur contenu est volatile et non sauvegardé par RMAN.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Impact sur la disponibilité</h5><p class="gp">La perte du dernier Control File rend la base irrécupérable — Oracle ne peut pas démarrer sans ce fichier. L'absence de SPFILE signifie que les modifications de paramètres sont perdues à chaque redémarrage. Le multiplexage (3 copies sur disques distincts) est la seule protection.</p><ul class="glist"><li>• Control File perdu : base de données irrécupérable</li><li>• SPFILE absent : configuration non persistante (PFILE uniquement)</li><li>• Multiplexage insuffisant : point unique de défaillance</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact sur la récupérabilité</h5><p class="gp">Moins de 3 groupes Redo crée un risque de contention (checkpoint not complete) et de perte de transactions. Sans mode ARCHIVELOG, la récupération point-in-time est impossible. La corruption d'un fichier peut passer inaperçue sans surveillance proactive.</p></div><div class="ginfo yellow"><h5 class="gh5">Impact sur les transactions</h5><p class="gp">Des datafiles sans AUTOEXTEND provoquent l'erreur ORA-01653 quand le tablespace est plein — toutes les opérations INSERT/UPDATE échouent instantanément. Activez AUTOEXTEND avec un MAXSIZE adapté (80% de l'espace disque) sur tous les datafiles critiques de production.</p></div>`,
    architecture: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌───────────────────────────────────────────────────────────────────┐
│                      INSTANCE ORACLE                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │   SPFILE     │  │  Control     │  │  Redo Logs   │           │
│  │ (Paramètres) │  │   Files      │  │ (Journaux)   │           │
│  │   1 fichier  │  │  ≥3 copies   │  │ ≥3 groupes   │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└───────────────────────────────────────────────────────────────────┘
                              │ Gère
                              ▼
┌───────────────────────────────────────────────────────────────────┐
│                    BASE DE DONNÉES ORACLE                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │  SYSTEM  │  │  SYSAUX  │  │   UNDO   │  │   DATA   │        │
│  │(critique)│  │(auxiliar)│  │(rollback)│  │ (métier) │        │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘        │
│       ▼             ▼             ▼             ▼               │
│  Datafile.dbf  Datafile.dbf  Datafile.dbf  Datafile.dbf         │
│  AUTOEXT ✓     AUTOEXT ✓     AUTOEXT ✓     AUTOEXT ✓            │
│                                                                   │
│  TEMP (Tempfiles)              ARCHIVE LOGS (si activé)          │
│  Opérations temporaires        Historique transactions            │
└───────────────────────────────────────────────────────────────────┘</pre></div></div></div><div class="mt4"><h4 class="gh4">Points Clés de l'Architecture</h4><ul class="glist"><li><span><strong>SPFILE :</strong> Un seul fichier, mais sauvegardé automatiquement par RMAN</span></li><li><span><strong>Control Files :</strong> Minimum 3 copies sur des disques différents</span></li><li><span><strong>Redo Logs :</strong> 3+ groupes avec 2+ membres chacun (multiplexage)</span></li><li><span><strong>Datafiles :</strong> AUTOEXTEND activé pour éviter ORA-01653</span></li></ul></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Utiliser SPFILE plutôt que PFILE</strong><p class="gp">Le SPFILE permet les modifications dynamiques des paramètres via ALTER SYSTEM SET ... SCOPE=BOTH et leur persistance après redémarrage. Sans SPFILE, chaque modification nécessite un arrêt/redémarrage. Vérifiez sa présence : SELECT value FROM V$PARAMETER WHERE name='spfile'.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Multiplexer les Control Files (3 copies minimum)</strong><p class="gp">Placez au minimum 3 copies du control file sur des disques physiquement distincts. Oracle écrit simultanément dans toutes les copies. La perte de la dernière copie rend la base irrécupérable. Configurable via ALTER SYSTEM SET control_files SCOPE=SPFILE.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Configurer 3+ Groupes Redo avec Multiplexage</strong><p class="gp">Oracle recommande au minimum 3 groupes Redo avec 2 membres chacun sur des disques distincts. Cela évite les « checkpoint not complete » et protège contre la perte d'un disque. Dimensionnez chaque groupe pour 15-30 minutes d'activité (200 MB - 1 GB selon la charge).</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Activer AUTOEXTEND sur les Datafiles Critiques</strong><p class="gp">Activez AUTOEXTEND avec NEXT = 500M-1G et MAXSIZE = 80% de l'espace disque disponible sur tous les datafiles de production. Sans AUTOEXTEND, un tablespace plein provoque immédiatement ORA-01653 et bloque toutes les transactions INSERT/UPDATE.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Activer le Mode ARCHIVELOG en Production</strong><p class="gp">Indispensable pour la récupération point-in-time (PITR), les sauvegardes à chaud (RMAN BACKUP DATABASE) et la réplication Data Guard. En mode NOARCHIVELOG, la récupération se limite au dernier backup complet à froid. Activation : SHUTDOWN → STARTUP MOUNT → ALTER DATABASE ARCHIVELOG → ALTER DATABASE OPEN.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Séparer les Fichiers sur Disques Distincts</strong><p class="gp">Placez datafiles, redo logs et archive logs sur des volumes physiques séparés. La séparation réduit la contention I/O et protège contre les pannes disque : si un volume tombe, les autres types de fichiers restent accessibles pour la récupération.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Configurer la Flash Recovery Area (FRA)</strong><p class="gp">Centralisez archivelogs, backups RMAN et flashback logs dans la FRA (DB_RECOVERY_FILE_DEST). Dimensionnez pour stocker au minimum 7 jours d'archives + 1 backup complet. Surveillez l'utilisation via V$RECOVERY_FILE_DEST — alertes automatiques à 85% et 97%.</p></div></li></ul>`,
    commands: `<div class="sy6"><div><h4 class="gh4 c-purple">Vérification SPFILE</h4><div class="sql-block"><h5 class="sql-h5">Vérifier si SPFILE est utilisé</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier la présence de SPFILE
SELECT value FROM v$parameter WHERE name = &#x27;spfile&#x27;;

-- Créer SPFILE depuis PFILE si nécessaire
CREATE SPFILE FROM PFILE;</pre></div></div></div><div><h4 class="gh4 c-blue">Control Files</h4><div class="sql-block"><h5 class="sql-h5">Lister les control files</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Voir les control files actuels
SELECT name, status FROM v$controlfile;

-- Ajouter un control file (modifier SPFILE puis redémarrer)
ALTER SYSTEM SET control_files=
  &#x27;/u01/oradata/cf1.ctl&#x27;,
  &#x27;/u02/oradata/cf2.ctl&#x27;,
  &#x27;/u03/oradata/cf3.ctl&#x27;
SCOPE=SPFILE;</pre></div></div></div><div><h4 class="gh4 c-green">Redo Logs</h4><div class="sql-block"><h5 class="sql-h5">Gérer les Redo Log Groups</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Voir les groupes et membres Redo
SELECT group#, members, bytes/1024/1024 size_mb, status
FROM v$log;

SELECT group#, member FROM v$logfile ORDER BY group#;

-- Ajouter un groupe multiplexé
ALTER DATABASE ADD LOGFILE GROUP 4
  (&#x27;/u01/redo/redo04a.log&#x27;, &#x27;/u02/redo/redo04b.log&#x27;)
  SIZE 200M;

-- Ajouter un membre à un groupe existant
ALTER DATABASE ADD LOGFILE MEMBER
  &#x27;/u02/redo/redo01b.log&#x27; TO GROUP 1;</pre></div></div></div><div><h4 class="gh4 c-orange">Datafiles et AUTOEXTEND</h4><div class="sql-block"><h5 class="sql-h5">Gérer AUTOEXTEND sur les datafiles</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Lister datafiles avec statut AUTOEXTEND
SELECT
  tablespace_name,
  file_name,
  ROUND(bytes/1024/1024) size_mb,
  autoextensible,
  ROUND(maxbytes/1024/1024/1024) max_gb
FROM dba_data_files
ORDER BY tablespace_name;

-- Activer AUTOEXTEND sur un datafile
ALTER DATABASE DATAFILE &#x27;/path/to/datafile.dbf&#x27;
  AUTOEXTEND ON NEXT 100M MAXSIZE 32G;</pre></div></div></div></div>`,
    strategies: `<div class="sy6"><div class="gcard teal"><h4 class="gh4">PME / Petites Bases (&lt; 100 GB)</h4><p class="gp note">10-50 utilisateurs, croissance modérée</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• SPFILE obligatoire (pas de PFILE)</li><li>• 2 control files sur disques différents</li><li>• 3 groupes Redo de 100-200 MB chacun</li><li>• AUTOEXTEND activé avec MAXSIZE = 2× taille actuelle</li><li>• Mode ARCHIVELOG activé</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration PME type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Créer SPFILE si absent
CREATE SPFILE FROM PFILE;

-- Ajouter un groupe Redo multiplexé
ALTER DATABASE ADD LOGFILE GROUP 3
  (&#x27;/u01/redo/redo03a.log&#x27;, &#x27;/u02/redo/redo03b.log&#x27;)
  SIZE 200M;

-- Activer ARCHIVELOG
SHUTDOWN IMMEDIATE;
STARTUP MOUNT;
ALTER DATABASE ARCHIVELOG;
ALTER DATABASE OPEN;</pre></div></div></div><div class="gcard blue"><h4 class="gh4">Enterprise / Grandes Bases (&gt; 500 GB)</h4><p class="gp note">500+ utilisateurs, haute disponibilité critique</p><p class="gp strong c-blue">Configuration avancée :</p><ul class="glist"><li>• SPFILE + sauvegarde automatique RMAN</li><li>• 3+ control files multiplexés (disques séparés)</li><li>• 4+ groupes Redo de 500 MB - 1 GB, multiplexés (2 membres)</li><li>• FRA configurée avec rétention 7+ jours</li><li>• Data Guard recommandé pour la haute disponibilité</li><li>• Séparation DATA/INDEX sur volumes distincts</li></ul><div class="sql-block"><h5 class="sql-h5">-- Configuration Enterprise type</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Multiplexer les control files sur 3 disques
ALTER SYSTEM SET control_files=
  &#x27;/u01/oradata/cf1.ctl&#x27;,
  &#x27;/u02/oradata/cf2.ctl&#x27;,
  &#x27;/u03/oradata/cf3.ctl&#x27;
SCOPE=SPFILE;

-- Configurer la FRA
ALTER SYSTEM SET db_recovery_file_dest=&#x27;/fra&#x27; SCOPE=BOTH;
ALTER SYSTEM SET db_recovery_file_dest_size=200G SCOPE=BOTH;

-- Groupes Redo Enterprise (1 GB, multiplexés)
ALTER DATABASE ADD LOGFILE GROUP 4
  (&#x27;/u01/redo/redo04a.log&#x27;, &#x27;/u02/redo/redo04b.log&#x27;)
  SIZE 1G;</pre></div></div></div></div>`,
    emergency: `<div class="gcard red"><h5 class="gh5 c-red"> Control File Perdu/Corrompu</h5><p class="gp">Sans control file, Oracle ne peut pas démarrer la base. Le multiplexage (3 copies minimum) est essentiel pour éviter ce scénario catastrophique.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les copies restantes
SELECT name, status FROM v$controlfile;

-- Copier une copie valide vers les emplacements manquants
-- cp /u01/oradata/cf1.ctl /u02/oradata/cf2.ctl

-- Si toutes perdues : restaurer depuis RMAN
RMAN&gt; RESTORE CONTROLFILE FROM AUTOBACKUP;
RMAN&gt; ALTER DATABASE MOUNT;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> Redo Log Corrompu</h5><p class="gp">Un redo log corrompu peut bloquer l'archivage et potentiellement causer une perte de transactions. La procédure dépend du statut du groupe (INACTIVE vs CURRENT).</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier le groupe affecté
SELECT group#, status, members, bytes/1024/1024 AS size_mb
FROM v$log;

-- Si INACTIVE : DROP et recréer
ALTER DATABASE DROP LOGFILE GROUP &amp;group_number;
ALTER DATABASE ADD LOGFILE GROUP &amp;group_number
  (&#x27;/u01/redo/redo_a.log&#x27;, &#x27;/u02/redo/redo_b.log&#x27;) SIZE 200M;

-- Si CURRENT : forcer un switch d&#x27;abord
ALTER SYSTEM SWITCH LOGFILE;</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> Datafile Saturé (ORA-01653)</h5><p class="gp">Tablespace plein — toutes les opérations INSERT/UPDATE échouent. Extension immédiate nécessaire suivie de l'activation d'AUTOEXTEND pour éviter la récurrence.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier le tablespace concerné
SELECT tablespace_name, file_name, bytes/1024/1024 AS size_mb
FROM dba_data_files
WHERE tablespace_name = &#x27;&amp;tablespace_name&#x27;;

-- Extension immédiate + activer AUTOEXTEND
ALTER DATABASE DATAFILE &#x27;&amp;datafile_path&#x27;
  AUTOEXTEND ON NEXT 500M MAXSIZE 50G;</pre></div></div></div><div class="mt3">oradbmon surveille en continu les fichiers critiques (control files, redo logs, AUTOEXTEND) et alerte en cas de configuration à risque.</div>`,
    decision_tree: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                    ┌─────────────────────────┐
                    │   Score Fichiers &lt; 80   │
                    └───────────┬─────────────┘
                                │
            ┌───────────────────┼───────────────────┐
            ▼                   ▼                   ▼
    ┌───────────────┐  ┌───────────────┐  ┌───────────────┐
    │ SPFILE absent │  │Control Files  │  │ Redo Groups   │
    │   (-25 pts)   │  │    &lt; 3        │  │    &lt; 3        │
    └───────┬───────┘  └───────┬───────┘  └───────┬───────┘
            ▼                  ▼                   ▼
    ┌───────────────┐  ┌───────────────┐  ┌───────────────┐
    │ CREATE SPFILE │  │ Multiplexer   │  │ Ajouter des   │
    │ FROM PFILE    │  │ sur 3 disques │  │ groupes Redo  │
    └───────────────┘  └───────────────┘  └───────────────┘
                    ┌───────────────────────┐
                    │ Activer AUTOEXTEND    │
                    │ avec MAXSIZE adapté   │
                    └───────────────────────┘</pre></div></div></div><div class="mt4"><div><h5 class="gh5 c-red">Chemin SPFILE</h5><p class="gp">CREATE SPFILE FROM PFILE si absent</p></div><div><h5 class="gh5 c-orange">Chemin Redondance</h5><p class="gp">Multiplexer control files et redo logs</p></div><div><h5 class="gh5 c-yellow">Chemin AUTOEXTEND</h5><p class="gp">Activer AUTOEXTEND avec MAXSIZE adapté</p></div></div>`,
    sql_verification: `<div data-slot="alert" role="alert"><div data-slot="alert-description">Ces requêtes permettent de vérifier indépendamment les données affichées par oradbmon. Exécutez-les dans SQL*Plus ou SQL Developer.</div></div><div class="sql-block"><h5 class="sql-h5">Vérification SPFILE</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT
  CASE WHEN value IS NOT NULL THEN &#x27;SPFILE OK&#x27; ELSE &#x27;PFILE - TO FIX&#x27; END as spfile_status,
  value as spfile_path
FROM v$parameter WHERE name = &#x27;spfile&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Comptage et statut Control Files</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, status FROM v$controlfile;

SELECT COUNT(*) as cf_count,
  CASE
    WHEN COUNT(*) &gt;= 3 THEN &#x27;OK&#x27;
    WHEN COUNT(*) = 2 THEN &#x27;WARNING&#x27;
    ELSE &#x27;CRITICAL&#x27;
  END as recommendation
FROM v$controlfile;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Redo Log Groups et Multiplexage</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT l.group#, l.members, l.bytes/1024/1024 as size_mb,
  l.status,
  CASE WHEN l.members &gt;= 2 THEN &#x27;Multiplexed&#x27; ELSE &#x27;NOT Multiplexed&#x27; END as multiplexing
FROM v$log l
ORDER BY l.group#;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Datafiles sans AUTOEXTEND</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT tablespace_name, file_name,
  ROUND(bytes/1024/1024) as size_mb, autoextensible
FROM dba_data_files
WHERE autoextensible = &#x27;NO&#x27;
ORDER BY tablespace_name;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir l'infrastructure de fichiers Oracle en bonne santé.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le score de santé des fichiers dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Contrôler que tous les control files sont accessibles</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Valider l'espace disponible sur les datafiles critiques</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">S'assurer que les Redo Logs ne présentent pas d'erreur</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Vérifier que le mode ARCHIVELOG fonctionne correctement</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser la croissance des datafiles sur la semaine</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Vérifier la redondance des control files (3 copies ?)</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Valider le multiplexage des Redo Logs (2 membres par groupe ?)</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Contrôler l'état de la FRA (espace disponible)</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Vérifier les sauvegardes RMAN récentes</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">S'assurer que AUTOEXTEND est activé sur tous les datafiles critiques</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Analyser les tendances de croissance sur le mois</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Valider les MAXSIZE des datafiles (marge suffisante ?)</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Tester la restauration d'un control file depuis backup</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Vérifier la cohérence entre les différentes copies de fichiers</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Optimiser la taille des Redo Logs si nécessaire</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Documenter les changements d'infrastructure</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Planifier les extensions de capacité si besoin</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Automatisez les vérifications avec des scripts RMAN ou SQL*Plus</li><li>Documentez chaque modification de l'infrastructure de fichiers</li><li>Testez régulièrement les procédures de récupération</li><li>Surveillez proactivement avec oradbmon pour anticiper les problèmes</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>La plupart de ces vérifications sont automatisées. Le score de santé des fichiers vous donne une vue d'ensemble instantanée de l'état de votre infrastructure.</p></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre SPFILE et PFILE ?</p><p class="gp">SPFILE est un fichier binaire modifiable dynamiquement avec ALTER SYSTEM. PFILE est un fichier texte (init.ora) nécessitant un redémarrage pour les modifications. SPFILE est recommandé en production.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Combien de control files dois-je avoir ?</p><p class="gp">Minimum 3 copies sur des disques physiquement distincts. Cela protège contre la perte d'un disque. Oracle ne peut pas démarrer sans control file valide.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Pourquoi multiplexer les Redo Logs ?</p><p class="gp">Le multiplexage (2+ membres par groupe) protège contre la corruption. Si un membre est perdu, Oracle utilise l'autre. Sans multiplexage, une corruption peut causer une perte de données.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Qu'est-ce que l'AUTOEXTEND et dois-je l'activer ?</p><p class="gp">AUTOEXTEND permet aux datafiles de croître automatiquement. Activez-le sur tous les tablespaces critiques pour éviter l'erreur ORA-01653. Définissez un MAXSIZE raisonnable.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Comment savoir si je suis en mode ARCHIVELOG ?</p><p class="gp">Exécutez "SELECT log_mode FROM v$database;". Si le résultat est ARCHIVELOG, le mode est activé. C'est indispensable pour les sauvegardes à chaud et la récupération PITR.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Qu'est-ce que la FRA (Flash Recovery Area) ?</p><p class="gp">C'est une zone de stockage centralisée pour les archivelogs, backups et flashback logs. Configurez-la avec DB_RECOVERY_FILE_DEST et une taille appropriée.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Comment le score des fichiers est-il calculé ?</p><p class="gp">Le score (0-100) évalue: SPFILE présent (25 pts), Control Files ≥3 (25 pts), Redo Groups ≥3 avec multiplexage (25 pts), et Datafiles avec AUTOEXTEND (25 pts).</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Que faire si mon score est inférieur à 80% ?</p><p class="gp">Consultez les recommandations oradbmon. Généralement: créez un SPFILE, ajoutez des control files, configurez plus de groupes Redo, et activez AUTOEXTEND.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Les tempfiles doivent-ils avoir AUTOEXTEND ?</p><p class="gp">Oui, recommandé. Les tempfiles sont utilisés pour les tris et jointures volumineuses. Sans AUTOEXTEND, des requêtes complexes peuvent échouer avec ORA-01652.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment sauvegarder les fichiers critiques ?</p><p class="gp">Utilisez RMAN pour sauvegarder automatiquement SPFILE et control files. Commande: BACKUP SPFILE; et BACKUP CURRENT CONTROLFILE;</p></div></div></div>`,
  },
  backups: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">FRA (Flash Recovery Area)</p><p class="gterm-d">Espace de stockage centralisé Oracle pour tous les fichiers de récupération (backups, archive logs, flashback logs). Gestion automatique de l'espace et des suppressions selon la politique de rétention.</p></div><div class="gterm-card"><p class="gterm-t">RMAN (Recovery Manager)</p><p class="gterm-d">Outil Oracle natif pour gérer les sauvegardes et restaurations. Automatise les backups, valide l'intégrité, gère les sauvegardes incrémentales et permet la récupération point-in-time.</p></div><div class="gterm-card"><p class="gterm-t">PITR (Point-In-Time Recovery)</p><p class="gterm-d">Récupération de la base à un instant précis dans le temps. Nécessite le mode ARCHIVELOG et des archive logs continus. Permet de récupérer jusqu'à la dernière transaction validée.</p></div><div class="gterm-card"><p class="gterm-t">Backup Set</p><p class="gterm-d">Format propriétaire RMAN compact et compressé. Contient plusieurs fichiers dans un format optimisé. Nécessite RMAN pour restauration.</p></div><div class="gterm-card"><p class="gterm-t">DataPump (expdp/impdp)</p><p class="gterm-d">Outil Oracle d'export/import logique. Exporte les données et métadonnées (schémas, tables) dans un format portable. Complémentaire à RMAN : idéal pour les migrations inter-versions, la portabilité cross-plateforme et les restaurations granulaires.</p></div><div class="gterm-card"><p class="gterm-t">Control File</p><p class="gterm-d">Fichier critique Oracle contenant la structure de la base (datafiles, redo logs). Sauvegardé automatiquement avec chaque backup RMAN. Indispensable pour ouvrir la base.</p></div><div class="gterm-card"><p class="gterm-t">Archive Log</p><p class="gterm-d">Copie des redo logs remplis contenant toutes les modifications de la base. Permet la récupération point-in-time. Généré uniquement en mode ARCHIVELOG.</p></div><div class="gterm-card"><p class="gterm-t">Retention Policy</p><p class="gterm-d">Règle définissant combien de temps RMAN conserve les sauvegardes avant suppression automatique. Exemples : 'RECOVERY WINDOW OF 7 DAYS' ou 'REDUNDANCY 3'.</p></div><div class="gterm-card"><p class="gterm-t">Flashback</p><p class="gterm-d">Technologies Oracle permettant de visualiser ou restaurer des données passées : Flashback Query (voir anciennes données), Flashback Table (restaurer table), Flashback Database (restaurer base entière).</p></div><div class="gterm-card"><p class="gterm-t">BCT (Block Change Tracking)</p><p class="gterm-d">Fichier Oracle traçant les blocs modifiés depuis la dernière sauvegarde. Accélère drastiquement les sauvegardes incrémentales en évitant de scanner toute la base.</p></div><div class="gterm-card"><p class="gterm-t">Redo Log</p><p class="gterm-d">Fichiers de journalisation en ligne (online redo logs). Enregistrent toutes les modifications de la base. Leur archivage génère les archive logs.</p></div><div class="gterm-card"><p class="gterm-t">Crosscheck</p><p class="gterm-d">Commande RMAN vérifiant la cohérence entre le catalogue et les fichiers physiques. Détecte les backups manquants ou corrompus. Commande : CROSSCHECK BACKUP.</p></div></div>`,
    what: `<p class="gp">Les sauvegardes Oracle sont des copies de votre base de données permettant de restaurer les données en cas de panne, erreur humaine ou corruption. RMAN (Recovery Manager) est l'outil Oracle natif pour gérer ces sauvegardes de manière optimisée.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Sauvegarde Complète (Full Backup)</h5><p class="gp">Copie intégrale de tous les fichiers de données (datafiles) et du control file. C'est la base de référence pour toute restauration. RMAN peut la compresser si vous l'activez (BACKUP AS COMPRESSED BACKUPSET, ratio typique 2:1 à 4:1). Commande : BACKUP DATABASE PLUS ARCHIVELOG. Recommandée au minimum une fois par semaine en production.</p></div><div class="ginfo green"><h5 class="gh5">Sauvegarde Incrémentale (Incremental)</h5><p class="gp">Copie uniquement les blocs modifiés depuis la dernière sauvegarde. Niveau 0 = base complète initiale, Niveau 1 = différentiel ou cumulatif. Avec Block Change Tracking (BCT) activé, RMAN identifie les blocs modifiés instantanément au lieu de scanner tous les datafiles — gain de temps jusqu'à 90%.</p></div><div class="ginfo amber"><h5 class="gh5">Archive Logs et PITR</h5><p class="gp">Les archive logs sont les copies des redo logs remplis, contenant toutes les transactions. Ils permettent la récupération point-in-time (PITR) — restaurer la base à un instant précis. Mode ARCHIVELOG requis. Sauvegardez-les régulièrement avec BACKUP ARCHIVELOG ALL DELETE INPUT (toutes les 15-30 min en production sensible, toutes les heures sinon) pour libérer l'espace FRA.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Perte de données irréversible</h5><p class="gp">Sans sauvegarde valide, un crash disque ou une corruption de données entraîne une perte définitive. En mode NOARCHIVELOG, toutes les transactions depuis le dernier backup sont perdues — potentiellement des jours entiers de travail.</p><ul class="glist"><li>• Crash disque = perte totale sans backup récent</li><li>• UPDATE/DELETE sans WHERE = destruction de données métier</li><li>• Ransomware = chiffrement irréversible sans copie hors-ligne</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact métier et financier</h5><p class="gp">Le RTO (Recovery Time Objective) définit le temps maximal de restauration acceptable — typiquement &lt; 4h en production. Le RPO (Recovery Point Objective) définit la perte de données maximale — typiquement &lt; 1h. Sans sauvegardes fréquentes, ces objectifs sont impossibles à respecter, exposant l'entreprise à des pertes financières et réglementaires.</p></div><div class="ginfo yellow"><h5 class="gh5">Conformité et audit</h5><p class="gp">Les réglementations (RGPD, SOX, PCI-DSS) exigent des plans de reprise d'activité documentés et testés. L'absence de sauvegardes validées est un motif de non-conformité lors des audits. Bonne pratique de l'industrie : la règle 3-2-1 — 3 copies, 2 supports différents, 1 hors site.</p></div>`,
    architecture: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌─────────────────────────────────────────────────────────────────────┐
│                    ORACLE DATABASE INSTANCE                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │  Datafiles   │  │ Control Files│  │  Redo Logs   │              │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘              │
└─────────┼──────────────────┼──────────────────┼────────────────────┘
          │                  │                  │
          ▼                  ▼                  ▼
    ┌─────────────────────────────────────────────────┐
    │            RMAN (Recovery Manager)              │
    │  • Sauvegardes complètes (Full)                 │
    │  • Sauvegardes incrémentales (Incremental)      │
    │  • Sauvegarde archive logs (ARCHIVELOG)          │
    └─────────────┬───────────────────────────────────┘
                  │
       ┌──────────┴──────────┐
       ▼                     ▼
┌──────────────────┐  ┌──────────────────┐
│ Flash Recovery   │  │ Destination      │
│ Area (FRA)       │  │ de sauvegarde    │
│ • Archive Logs   │  │ • Disque externe │
│ • Flashback Logs │  │ • NAS/SAN        │
│ • Backup Sets    │  │ • Bande          │
└──────────────────┘  └──────────────────┘

Mode ARCHIVELOG :
✅ Récupération point-in-time (PITR) possible
✅ Perte de données minimale (RPO &lt; 1h)
✅ Sauvegarde à chaud (base en ligne)

Mode NOARCHIVELOG :
❌ Récupération point-in-time impossible
❌ Perte données = depuis dernière sauvegarde (RPO élevé)
⚠️  Sauvegarde à froid uniquement (shutdown requis)</pre></div></div></div><div class="sy3 mt4"><div class="gcard purple"><div class="mb3"><h4 class="gh4 c-purple">Flash Recovery Area (FRA)</h4></div><p class="gp">Méthode moderne (Oracle 10g+)</p><ul class="glist"><li> Gestion automatique : Oracle purge automatiquement selon retention policy</li><li> Centralisation : Backups + Archives + Flashback au même endroit</li><li> Alertes intégrées : Oracle surveille l'espace automatiquement</li></ul></div><div class="gcard blue"><div class="mb3"><h4 class="gh4 c-blue">LOG_ARCHIVE_DEST</h4></div><p class="gp">Méthode traditionnelle (Oracle 8i+)</p><ul class="glist"><li> Contrôle manuel : Vous gérez vous-même la purge des archives</li><li> Surveillance manuelle : Vous devez surveiller l'espace disque</li><li> Risque de saturation : Le disque peut se remplir si oubli de purge</li></ul></div></div><div data-slot="alert" role="alert" class="mt4"><div data-slot="alert-title">Votre configuration actuelle</div><div data-slot="alert-description">Vous utilisez LOG_ARCHIVE_DEST (méthode traditionnelle). Pour bénéficier de la gestion automatique Oracle, envisagez une migration vers FRA.</div></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Planifier un Calendrier de Sauvegarde Régulier</strong><p class="gp">Sauvegarde complète hebdomadaire (dimanche), incrémentale quotidienne (L-S), archive logs toutes les 15-30 minutes</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Tester Régulièrement les Restaurations</strong><p class="gp">Validez mensuellement vos backups avec RESTORE DATABASE VALIDATE ou un test de restauration réel en environnement de test</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Appliquer la Règle 3-2-1</strong><p class="gp">3 copies de vos données, sur 2 supports différents (disque + bande ou cloud), dont 1 hors site pour protection contre sinistres</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Surveiller Quotidiennement la Santé des Backups</strong><p class="gp">Vérifiez chaque matin l'état des sauvegardes via V$RMAN_STATUS, alert.log et oradbmon. Corrigez immédiatement les échecs.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Activer le Mode ARCHIVELOG en Production</strong><p class="gp">Indispensable pour la récupération point-in-time (PITR). Sans ARCHIVELOG, vous ne pouvez restaurer qu'au dernier backup complet.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Activer Block Change Tracking (BCT)</strong><p class="gp">Accélère les sauvegardes incrémentales de 10x ou plus en évitant le scan complet des datafiles. Commande : ALTER DATABASE ENABLE BLOCK CHANGE TRACKING.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Configurer CONTROLFILE AUTOBACKUP</strong><p class="gp">Sauvegardez automatiquement le control file après chaque backup. Commande : CONFIGURE CONTROLFILE AUTOBACKUP ON. Critique pour la récupération.</p></div></li><li class="gbp-item"><span class="gbp-num">8</span><div><strong class="gbp-t">Compléter avec des Exports Logiques DataPump</strong><p class="gp">En complément de RMAN, planifiez des exports DataPump (expdp) des schémas applicatifs critiques. Permet les migrations inter-versions, la portabilité cross-plateforme et les restaurations granulaires (table, schéma).</p></div></li></ul>`,
    commands: `<div><h4 class="gh4 c-purple">Configuration</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Configurer la FRA</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Configurer Flash Recovery Area
-- Taille et chemin en exemple : à adapter à votre volumétrie
ALTER SYSTEM SET db_recovery_file_dest_size = 50G SCOPE=BOTH;
ALTER SYSTEM SET db_recovery_file_dest = &#x27;/u01/app/oracle/fra&#x27; SCOPE=BOTH;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Définir la politique de rétention</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Politique de rétention sur 7 jours
RMAN&gt; CONFIGURE RETENTION POLICY TO RECOVERY WINDOW OF 7 DAYS;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Activer Block Change Tracking</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Activer le suivi des blocs modifiés
ALTER DATABASE ENABLE BLOCK CHANGE TRACKING
USING FILE &#x27;/u01/app/oracle/oradata/ORCL/bct.dbf&#x27;;</pre></div></div></div></div><div><h4 class="gh4 c-green">Sauvegardes</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Sauvegarde complète</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Sauvegarde complète + archive logs
RMAN&gt; BACKUP DATABASE PLUS ARCHIVELOG DELETE INPUT;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sauvegarde incrémentale niveau 0 (base)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Base pour les sauvegardes incrémentales
RMAN&gt; BACKUP INCREMENTAL LEVEL 0 DATABASE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sauvegarde incrémentale niveau 1</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Seulement les blocs modifiés depuis niveau 0 ou 1
RMAN&gt; BACKUP INCREMENTAL LEVEL 1 DATABASE;</pre></div></div></div></div><div><h4 class="gh4 c-blue">Restauration</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Valider une sauvegarde</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier que les backups sont utilisables sans restaurer
RMAN&gt; RESTORE DATABASE VALIDATE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Restaurer base complète</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Restauration complète de la base
RMAN&gt; STARTUP MOUNT;
RMAN&gt; RESTORE DATABASE;
RMAN&gt; RECOVER DATABASE;
RMAN&gt; ALTER DATABASE OPEN RESETLOGS;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Récupération point-in-time</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Restauration à un instant précis (nécessite ARCHIVELOG)
RMAN&gt; RUN {
  SET UNTIL TIME &quot;TO_DATE(&#x27;2025-01-15 10:30:00&#x27;,&#x27;YYYY-MM-DD HH24:MI:SS&#x27;)&quot;;
  RESTORE DATABASE;
  RECOVER DATABASE;

}
RMAN&gt; ALTER DATABASE OPEN RESETLOGS;</pre></div></div></div></div><div><h4 class="gh4 c-orange">Maintenance</h4><div class="sy3"><div class="sql-block"><h5 class="sql-h5">Supprimer backups obsolètes</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Supprimer les backups au-delà de la fenêtre de rétention
RMAN&gt; DELETE OBSOLETE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier cohérence catalogue</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier et nettoyer le catalogue RMAN
RMAN&gt; CROSSCHECK BACKUP;
RMAN&gt; DELETE EXPIRED BACKUP;</pre></div></div></div></div>`,
    strategies: `<div><h4 class="gh4 c-teal">Stratégie PME / PMI (Simple)</h4><p class="gp note">Base de production &lt; 500 GB, RPO 1-2h, RTO 4h</p><ul class="glist"><li>Sauvegarde complète : 1x par semaine (dimanche)</li><li>Incrémentale : quotidienne</li><li>Archive logs : toutes les 30 min</li><li>DataPump : export hebdomadaire des schémas applicatifs (expdp)</li></ul><div class="sql-block"><h5 class="sql-h5">Script PME</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Script sauvegarde PME
RMAN&gt; BACKUP INCREMENTAL LEVEL 1
      CUMULATIVE DATABASE
      PLUS ARCHIVELOG DELETE INPUT;</pre></div></div></div><div><h4 class="gh4 c-blue">Stratégie Entreprise (Avancée)</h4><p class="gp note">Base critique &gt; 1 TB, RPO &lt; 15min, RTO &lt; 2h</p><ul class="glist"><li>Incrémentale niveau 0 : 1x par semaine</li><li>Incrémentale niveau 1 : quotidienne</li><li>Archive logs : toutes les 15 min</li><li>BCT activé obligatoire</li><li>DataPump : export quotidien des schémas critiques, conservation 30 jours</li></ul><div class="sql-block"><h5 class="sql-h5">Script Enterprise</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Script Enterprise avec parallélisme
RMAN&gt; CONFIGURE DEVICE TYPE DISK PARALLELISM 4;
RMAN&gt; BACKUP AS COMPRESSED BACKUPSET
      INCREMENTAL LEVEL 1
      DATABASE
      PLUS ARCHIVELOG DELETE ALL INPUT;</pre></div></div></div><div><h4 class="gh4 c-purple">Calcul Taille FRA Nécessaire</h4><p class="gp">FRA = (Taille_Base × Nb_Backups_Complets) + (Archive_Logs_Par_Jour × Nb_Jours_Rétention) + Marge_Sécurité_20%</p><div class="sql-block"><h5 class="sql-h5">Calculer taille recommandée</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Estimation taille FRA recommandée
SELECT
  ROUND(SUM(bytes)/1024/1024/1024 * 3, 0) AS &quot;FRA Recommandée (GB)&quot;
FROM dba_data_files;</pre></div></div></div>`,
    emergency: `<div><h5 class="gh5 c-red">FRA Saturée (100% pleine)</h5><p class="gp">Erreur ORA-19809 : limit exceeded for recovery files</p><div class="sql-block"><h5 class="sql-h5">Commandes d'urgence :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 1. Libérer espace immédiatement
RMAN&gt; DELETE OBSOLETE;
RMAN&gt; DELETE EXPIRED BACKUP;

-- 2. Si toujours saturé, augmenter temporairement (100G en exemple, à adapter)
ALTER SYSTEM SET db_recovery_file_dest_size = 100G SCOPE=BOTH;

-- 3. Sauvegarder et purger les archives
RMAN&gt; BACKUP ARCHIVELOG ALL DELETE INPUT;</pre></div></div></div><div><h5 class="gh5 c-orange">Backup Corrompu</h5><p class="gp">Erreur RMAN-06026 ou ORA-19566 lors d'une tentative de restauration. Vérifiez l'intégrité des backups existants.</p><div class="sql-block"><h5 class="sql-h5">Diagnostic :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Valider les backups existants
RMAN&gt; RESTORE DATABASE VALIDATE;

-- Si corruption détectée, utiliser backup précédent
RMAN&gt; LIST BACKUP SUMMARY;
RMAN&gt; RESTORE DATABASE VALIDATE
      FROM TAG=&#x27;BACKUP_VALIDE&#x27;;</pre></div></div></div><div><h5 class="gh5 c-yellow">Activer ARCHIVELOG (Procédure Complète)</h5><p class="gp">Nécessite redémarrage base (SHUTDOWN + STARTUP) → Prévoir fenêtre maintenance</p><div class="sql-block"><h5 class="sql-h5">Commandes complètes :</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 1. Arrêter proprement
SQL&gt; SHUTDOWN IMMEDIATE;

-- 2. Démarrer en mount
SQL&gt; STARTUP MOUNT;

-- 3. Activer ARCHIVELOG
SQL&gt; ALTER DATABASE ARCHIVELOG;

-- 4. Ouvrir la base
SQL&gt; ALTER DATABASE OPEN;

-- 5. Vérifier le mode
SQL&gt; SELECT LOG_MODE FROM V$DATABASE;

-- 6. Faire une sauvegarde immédiatement
RMAN&gt; BACKUP DATABASE PLUS ARCHIVELOG;</pre></div></div></div><div><h5 class="gh5 c-purple">Datafile Perdu ou Endommagé</h5><p class="gp">Erreur ORA-01110 ou ORA-01157 indiquant un datafile inaccessible. Restauration ciblée possible sans arrêter toute la base.</p><div class="sql-block"><h5 class="sql-h5">Restauration ciblée</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 1. Mettre le datafile offline
SQL&gt; ALTER DATABASE DATAFILE &#x27;/path/to/datafile.dbf&#x27; OFFLINE;

-- 2. Restaurer depuis le backup RMAN
RMAN&gt; RESTORE DATAFILE &#x27;/path/to/datafile.dbf&#x27;;
RMAN&gt; RECOVER DATAFILE &#x27;/path/to/datafile.dbf&#x27;;

-- 3. Remettre en ligne
SQL&gt; ALTER DATABASE DATAFILE &#x27;/path/to/datafile.dbf&#x27; ONLINE;</pre></div></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description">oradbmon détecte les symptômes de FRA saturée, d'échecs de sauvegarde et de datafiles manquants via l'analyse du fichier alert.log (module Alertes) et les vues RMAN standard (V$RMAN_BACKUP_JOB_DETAILS, V$RMAN_OUTPUT).</div></div>`,
    decision_tree: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                    Base de Données Oracle
                              │
              ┌───────────────┴───────────────┐
              │                               │
        PRODUCTION                      DEV / TEST
        (Critique)                      (Non critique)
              │                               │
              ▼                               ▼
    ┌─────────────────┐            ┌─────────────────┐
    │ Perte données   │            │ Données         │
    │ acceptable ?    │            │ réplicables ?   │
    └─────────────────┘            └─────────────────┘
              │                               │
      ┌───────┴───────┐               ┌───────┴───────┐
      │ NON           │ OUI           │ OUI           │ NON
      ▼               ▼               ▼               ▼
  ARCHIVELOG ✅   Évaluer RPO    NOARCHIVELOG ⚠️  ARCHIVELOG ✅
  │                   │           acceptable       recommandé
  │                   │
  │           RPO &lt; 1h requis ?
  │               │
  │       ┌───────┴───────┐
  │       │ OUI           │ NON
  │       ▼               ▼
  │   ARCHIVELOG ✅   NOARCHIVELOG ⚠️
  │                   (backup quotidien)
  │
  ├─ Configuration FRA recommandée
  ├─ Sauvegarde archive logs : toutes les 15-30 min
  ├─ RPO atteignable : &lt; 30 min
  └─ PITR (Point-In-Time Recovery) : possible

╔══════════════════════════════════════════════════════════════╗
║  RÈGLE D&#x27;OR : TOUJOURS ARCHIVELOG EN PRODUCTION              ║
║  Exception : Base de test avec données réplicables           ║
╚══════════════════════════════════════════════════════════════╝</pre></div></div></div><div><div>✓</div><div><p class="gp strong c-green">OUI, activer ARCHIVELOG si :</p><ul class="glist"><li>Base de données de production</li><li>Perte de données inacceptable (RPO &lt; 1h requis)</li><li>Besoin de récupération point-in-time (PITR)</li><li>Base doit rester en ligne pendant backup</li><li>Conformité réglementaire (RGPD, SOX, etc.)</li></ul></div></div><div><div>✗</div><div><p class="gp strong c-red">NON, NOARCHIVELOG acceptable si :</p><ul class="glist"><li>Base de test/développement</li><li>Données non critiques ou réplicables</li><li>Backup quotidien suffisant</li><li>Espace disque très limité</li></ul></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Recommandation oradbmon :</p><p>Activez ARCHIVELOG sur TOUTES les bases de production. Configurez FRA avec taille = 2-3× base de données. Sauvegardez les archive logs toutes les 15-30 minutes.</p></div></div><div><p class="gp strong c-gray">Votre configuration actuelle :</p><div><div>ARCHIVELOG</div><span>→ Configuration optimale pour la production</span></div></div>`,
    sql_verification: `<div class="sql-block"><h5 class="sql-h5">Vue d'ensemble de la FRA</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- État de la Flash Recovery Area
SELECT
  NAME,
  ROUND(SPACE_LIMIT/1024/1024/1024, 2) AS &quot;Taille (GB)&quot;,
  ROUND(SPACE_USED/1024/1024/1024, 2) AS &quot;Utilisé (GB)&quot;,
  ROUND(SPACE_RECLAIMABLE/1024/1024/1024, 2) AS &quot;Récupérable (GB)&quot;,
  ROUND((SPACE_USED-SPACE_RECLAIMABLE)/NULLIF(SPACE_LIMIT,0)*100, 1) AS &quot;% Utilisé Net&quot;
FROM V$RECOVERY_FILE_DEST;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Dernières sauvegardes RMAN</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Historique des sauvegardes des 7 derniers jours
SELECT
  INPUT_TYPE AS &quot;Type&quot;,
  STATUS AS &quot;Statut&quot;,
  TO_CHAR(START_TIME, &#x27;DD/MM/YYYY HH24:MI&#x27;) AS &quot;Début&quot;,
  TO_CHAR(END_TIME, &#x27;DD/MM/YYYY HH24:MI&#x27;) AS &quot;Fin&quot;,
  ROUND(OUTPUT_BYTES/1024/1024/1024, 2) AS &quot;Taille (GB)&quot;
FROM V$RMAN_BACKUP_JOB_DETAILS
WHERE START_TIME &gt; SYSDATE - 7
ORDER BY START_TIME DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Mode ARCHIVELOG et destinations</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier le mode ARCHIVELOG et les destinations
SELECT LOG_MODE, FORCE_LOGGING, DATABASE_ROLE
FROM V$DATABASE;

-- Destinations d&#x27;archivage actives
SELECT DEST_ID, STATUS, DESTINATION
FROM V$ARCHIVE_DEST
WHERE STATUS = &#x27;VALID&#x27;;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir vos sauvegardes en bonne santé. Suivez ces vérifications régulièrement pour éviter les incidents de production.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier le succès des backups de la nuit dans oradbmon ou alert.log</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Contrôler l'espace FRA (objectif : &lt; 80% d'utilisation)</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier la génération des archive logs (mode ARCHIVELOG actif)</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Consulter alert.log pour erreurs RMAN ou problèmes de backup</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Valider que les jobs de backup sont bien planifiés pour cette nuit</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Exécuter CROSSCHECK BACKUP pour synchroniser le catalogue RMAN</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Supprimer les backups obsolètes avec DELETE OBSOLETE</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Valider un backup aléatoire avec VALIDATE BACKUP</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Vérifier la copie hors site des backups (bande, cloud, site distant)</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Analyser la tendance de croissance de la FRA</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Contrôler la fréquence de génération des archive logs</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Tester une restauration complète en environnement de test</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Réviser la politique de rétention RMAN (RECOVERY WINDOW)</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Documenter les changements de configuration RMAN effectués</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Évaluer les besoins d'espace FRA pour les 3 prochains mois</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Vérifier les performances des backups (durée, débit, compression)</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Mettre à jour la documentation de reprise d'activité (PRA/DRP)</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Former les équipes aux procédures de restauration d'urgence</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Configurez CONFIGURE CONTROLFILE AUTOBACKUP ON pour sécuriser le fichier de contrôle</li><li>Activez Block Change Tracking (BCT) pour accélérer les backups incrémentaux de 10x</li><li>Gardez toujours au moins 2 copies de vos backups sur des supports différents</li><li>Testez régulièrement vos restaurations : un backup non testé n'est pas un backup !</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>Le Score de Sauvegarde agrège toutes ces métriques et vous alerte proactivement en cas de problème. Surveillez la FRA, les backups obsolètes et la validité des sauvegardes en un coup d'œil.</p></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre sauvegarde à froid et à chaud ?</p><p class="gp">• À FROID (cold backup) : Base arrêtée (SHUTDOWN). Nécessaire en mode NOARCHIVELOG. Garantie cohérence mais indisponibilité.
• À CHAUD (hot backup) : Base en ligne. Requiert mode ARCHIVELOG. Zéro downtime mais nécessite archive logs pour cohérence lors restauration.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">À quelle fréquence dois-je sauvegarder ma base Oracle ?</p><p class="gp">Dépend de votre RPO (perte de données acceptable) :
• RPO &lt; 1h : ARCHIVELOG + backup archive logs toutes les heures + backup complet quotidien
• RPO 1-4h : ARCHIVELOG + backup complet quotidien + incrémentales toutes les 4h
• RPO &gt; 4h : Backup complet quotidien (minimum absolu)

Règle d'or : Plus votre RPO est court, plus vous devez sauvegarder fréquemment.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Combien d'espace disque nécessite la Flash Recovery Area (FRA) ?</p><p class="gp">Formule : FRA = (Taille_Base × Nb_Backups) + (Archive_Logs_Jour × Jours_Rétention) + Marge_20%

Exemple : Base 200GB, 2 backups, 15GB archive logs/jour, rétention 7j :
FRA = (200×2) + (15×7) + 20% = 400 + 105 + 101 = 606 GB

Minimum recommandé : 2-3× taille de la base. Idéal : 4-5× pour environnements critiques.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Que faire si ma Flash Recovery Area (FRA) est pleine ?</p><p class="gp">Actions IMMÉDIATES (ordre de priorité) :
1. Augmenter taille FRA temporairement : ALTER SYSTEM SET DB_RECOVERY_FILE_DEST_SIZE=XXG;
2. Backup archive logs : BACKUP ARCHIVELOG ALL DELETE INPUT;
3. Supprimer obsolètes : DELETE NOPROMPT OBSOLETE;
4. Si urgence critique : supprimer manuellement vieux backups via RMAN

Prévention : Alertes à 70% et 85%, automation DELETE OBSOLETE quotidien.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Backup Set vs Image Copy : quelle différence ?</p><p class="gp">• BACKUP SET (défaut RMAN) : Format propriétaire compressé. Plusieurs fichiers groupés. Compact mais nécessite RMAN pour restaurer.
• IMAGE COPY : Copie bit-à-bit identique. Utilisable directement (SWITCH DATAFILE). Plus rapide à restaurer mais occupe 2-3× plus d'espace.

Recommandation : Backup Set pour sauvegardes régulières, Image Copy pour bases critiques nécessitant restauration ultra-rapide.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment tester que mes sauvegardes fonctionnent vraiment ?</p><p class="gp">3 niveaux de test (du plus rapide au plus complet) :

Niveau 1 (quotidien, 30s) : RESTORE DATABASE VALIDATE;
Niveau 2 (hebdomadaire, 5-10min) : RESTORE DATABASE PREVIEW; + vérification fichiers physiques
Niveau 3 (mensuel, 1-2h) : Restauration complète sur serveur isolé + ouverture base + requêtes SQL

Le niveau 3 est OBLIGATOIRE pour garantir recoverabilité réelle.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">RMAN vs Export DataPump : quelle différence ?</p><p class="gp">Deux outils COMPLÉMENTAIRES, pas concurrents :

• RMAN (Recovery Manager) :
  Backup physique (blocs Oracle)
  Récupération point-in-time
  Restauration complète base
  Pas de migration entre versions/OS

• DataPump (expdp/impdp) :
  Export logique (données+metadata)
  Migration inter-versions/OS
  Export sélectif (schemas, tables)
  Pas de PITR, pas de récupération crash

Bonne pratique : RMAN pour disaster recovery + DataPump pour migrations/archives.

oradbmon détecte automatiquement l'activité DataPump via DBA_DATAPUMP_JOBS, les tables master résiduelles et Oracle Scheduler. Consultez l'onglet DataPump pour le détail.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Dois-je activer ARCHIVELOG pour une base de test/développement ?</p><p class="gp">Généralement NON pour test/dev, sauf si :

Base de test jetable : NOARCHIVELOG suffit (backup quotidien)
Base de test avec données importantes : ARCHIVELOG recommandé
Base de recette (UAT) pré-production : ARCHIVELOG OBLIGATOIRE
Base de dev avec données sensibles RGPD : ARCHIVELOG + backups

Avantages NOARCHIVELOG dev : Moins d'espace disque, moins de gestion, redémarrages plus rapides.
Inconvénients : Perte données depuis dernier backup si crash.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Combien de temps garder mes sauvegardes (retention policy) ?</p><p class="gp">Dépend de besoins métier + légal :

• Minimum technique : 7 jours (RECOVERY WINDOW OF 7 DAYS)
• Standard PME : 14-30 jours
• Entreprise : 30-90 jours + archives annuelles
• Secteur régulé (finance, santé) : 7-10 ans (archives légales)

Stratégie multi-niveaux recommandée :
- Disque FRA : 7-14 jours (accès rapide)
- Bande/NAS : 30-90 jours (archivage)
- Cloud/Coffre : 1-10 ans (conformité)

Commande RMAN : CONFIGURE RETENTION POLICY TO RECOVERY WINDOW OF 30 DAYS;</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Que signifie 'RECOVERY WINDOW OF 7 DAYS' vs 'REDUNDANCY 3' ?</p><p class="gp">Deux façons de définir la rétention RMAN :

• RECOVERY WINDOW OF X DAYS :
  → Conserver backups permettant restauration sur X jours glissants
  → Exemple : WINDOW 7 DAYS = je peux restaurer à n'importe quel moment des 7 derniers jours
  → Recommandé : Plus flexible, adapté à PITR

• REDUNDANCY X :
  → Conserver X copies de chaque fichier
  → Exemple : REDUNDANCY 3 = garder 3 backups complets minimum
  → Plus simple mais moins flexible

Recommandation : Privilégier RECOVERY WINDOW pour bases de production.</p></div></div><div class="faq-item"><span class="faq-num">11</span><div class="faq-body"><p class="faq-q">Comment oradbmon calcule-t-il la fraîcheur d'une sauvegarde ?</p><p class="gp">oradbmon utilise une approche intelligente basée sur la fréquence détectée :

1. Détection automatique : Analyse les 30 derniers jours d'historique pour identifier votre cycle de sauvegarde (quotidien, hebdomadaire, mensuel)

2. Seuils dynamiques adaptés à votre cycle :
   • Quotidien : Excellent ≤1.5j, Bon ≤3j
   • Hebdomadaire : Excellent ≤10.5j, Bon ≤14j
   • Mensuel : Excellent = cycle×1.5, Bon = cycle×2

3. Avantage : Un backup du vendredi reste "Excellent" le dimanche car il respecte le cycle normal + 50% de marge

Cette approche évite les faux positifs des outils à seuils fixes (24h/48h/72h) qui pénaliseraient injustement les sauvegardes hebdomadaires planifiées.</p></div></div></div>`,
  },
  oracle_alerts: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">Alert.log</p><p class="gterm-d">Fichier journal principal où Oracle consigne tous les événements importants : démarrages, arrêts, erreurs (ORA-xxxxx), avertissements et opérations de maintenance. C'est la première source à consulter en cas de problème. oradbmon analyse ce fichier automatiquement.</p></div><div class="gterm-card"><p class="gterm-t">ORA-xxxxx</p><p class="gterm-d">Code d'erreur Oracle standard à 5 chiffres identifiant précisément le type de problème. Exemples courants : ORA-01654 = espace disque insuffisant, ORA-00600 = erreur interne grave nécessitant Oracle Support, ORA-01555 = problème de performance sur les lectures longues.</p></div><div class="gterm-card"><p class="gterm-t">TNS-xxxxx</p><p class="gterm-d">Erreur de connexion réseau Oracle (Transparent Network Substrate). Indique un problème entre votre application et la base : listener non démarré, service introuvable, timeout réseau. La base peut être fonctionnelle mais inaccessible depuis le réseau.</p></div><div class="gterm-card"><p class="gterm-t">DIAG-LONG</p><p class="gterm-d">Classification 100 % propriétaire oradbmon (pas un code Oracle officiel) pour les messages système alert.log sans code ORA standard. Réparti en 24 sous-catégories (TNS_NETWORK, PROCESS_STARTUP, CHECKPOINT, ARCHIVE_LOG, RMAN_BACKUP, etc.) selon le pattern détecté. Onglet Analyse détaillée affiche chaque sous-cat séparément ; Actions Recommandées propose un script SQL ciblé par sous-cat.</p></div><div class="gterm-card"><p class="gterm-t">Sévérité</p><p class="gterm-d">Niveau d'urgence d'une alerte. CRITIQUE (rouge) = action immédiate requise, risque d'arrêt de service. AVERTISSEMENT (orange) = à surveiller, planifier une intervention. INFO (bleu) = journalisation normale, aucune action nécessaire. Le score de santé est calculé selon cette classification.</p></div><div class="gterm-card"><p class="gterm-t">Sévérité prioritaire (worst severity)</p><p class="gterm-d">Doctrine oradbmon : un groupe d'alertes agrégées hérite TOUJOURS de la sévérité la plus haute observée parmi les occurrences, JAMAIS de la sévérité majoritaire (statistique). Exemple : 87 alertes info + 3 critiques = groupe affiché CRITIQUE (pas info). Cette règle garantit qu'aucune erreur grave minoritaire n'est masquée par un bruit de fond informatif majoritaire.</p></div><div class="gterm-card"><p class="gterm-t">ADR (Automatic Diagnostic Repository)</p><p class="gterm-d">Répertoire centralisé où Oracle stocke tous les fichiers de diagnostic depuis la version 11g : alert.log, fichiers trace (.trc), rapports d'incidents. Chemin standard : $ORACLE_BASE/diag/rdbms/[NOM_BASE]/[INSTANCE]/. Facilite le diagnostic et le support.</p></div><div class="gterm-card"><p class="gterm-t">Listener</p><p class="gterm-d">Processus Oracle qui écoute les demandes de connexion réseau sur le port 1521 (par défaut). Si le listener est arrêté, aucune nouvelle connexion n'est possible (les sessions existantes restent actives). Commandes de gestion : lsnrctl start, lsnrctl stop, lsnrctl status.</p></div><div class="gterm-card"><p class="gterm-t">ORA-00600</p><p class="gterm-d">Erreur interne Oracle très grave signalant un bug du noyau ou une corruption mémoire. Ne JAMAIS ignorer cette erreur ! Action immédiate : capturer le message complet avec les arguments [xxx], vérifier les fichiers trace générés, et contacter Oracle Support avec un SR prioritaire.</p></div><div class="gterm-card"><p class="gterm-t">Checkpoint</p><p class="gterm-d">Opération de synchronisation où Oracle écrit les données modifiées en mémoire (dirty blocks) vers les fichiers sur disque. Garantit la cohérence des données en cas de crash. Un checkpoint apparaît dans les logs lors des arrêts propres de l'instance.</p></div><div class="gterm-card"><p class="gterm-t">ADRCI</p><p class="gterm-d">Utilitaire en ligne de commande Oracle pour administrer l'ADR. Permet de : consulter les alertes récentes, purger les anciens fichiers de diagnostic, créer des packages IPS (Incident Package Service) pour Oracle Support. Alternative moderne à la lecture manuelle des logs.</p></div><div class="gterm-card"><p class="gterm-t">Agrégation</p><p class="gterm-d">Fonctionnalité oradbmon regroupant les alertes identiques pour faciliter l'analyse. Par exemple, 50 occurrences de ORA-01555 sont affichées comme "ORA-01555 (×50)" au lieu de 50 lignes séparées. Réduit le bruit visuel et aide à identifier les problèmes récurrents.</p></div></div>`,
    what: `<p class="gp">Une alerte Oracle est un message enregistré par la base de données pour signaler un événement important : erreur, avertissement ou simple information. Ces alertes permettent de diagnostiquer les problèmes et d'anticiper les pannes. oradbmon analyse automatiquement ces alertes pour vous alerter des situations critiques.</p><div><h4 class="gh4">Niveaux de Sévérité des Alertes</h4><ul class="glist"><li><div><strong class="gstrong">CRITIQUE :</strong> Erreurs graves nécessitant une action immédiate. Exemples : ORA-00600 (erreur interne), ORA-07445 (crash mémoire), corruption de données, tablespace critique saturé.</div></li><li><div><strong class="gstrong">AVERTISSEMENT :</strong> Problèmes à surveiller pouvant devenir critiques. Exemples : espace disque limité, performances dégradées, ORA-01555 (snapshot too old), erreurs de connexion répétées.</div></li><li><div><strong class="gstrong">INFO :</strong> Événements normaux de journalisation. Exemples : démarrage/arrêt de l'instance, checkpoints réussis, archivage des redo logs, opérations de maintenance planifiées.</div></li></ul></div><div><h4 class="gh4">Sources d'Alertes Surveillées</h4><ul class="glist"><li><div><strong>Alert.log :</strong> Fichier texte principal contenant l'historique complet des événements Oracle depuis le démarrage de la base.</div></li><li><div><strong>V$DIAG_ALERT_EXT :</strong> Vue système Oracle structurée permettant des requêtes SQL sur les alertes avec timestamps précis et filtres.</div></li><li><div><strong>ADR (Automatic Diagnostic Repository) :</strong> Répertoire centralisé contenant les traces, incidents et rapports de diagnostic générés automatiquement.</div></li></ul></div><div><h4 class="gh4">Comment oradbmon simplifie l'analyse</h4><p class="gp">Un fichier alert.log brut peut contenir plusieurs centaines d'occurrences d'une même erreur sur 24 h. oradbmon regroupe automatiquement les alertes identiques (même code Oracle, même type de message système) en cards uniques pour faciliter la lecture, en conservant compteur d'occurrences et échantillons représentatifs.</p><div class="mb4"><div><p class="gp strong c-amber">Comment ça marche</p><ul class="glist"><li>• Groupage par code Oracle natif (ORA-XXXXX, TNS-XXXXX)</li><li>• Messages système sans code ORA → classification DIAG-LONG (24 sous-cat)</li><li>• Chaque card affiche le nombre d'occurrences (× N)</li></ul></div><div><p class="gp strong c-amber">Ce qui est préservé intégralement</p><ul class="glist"><li>• Tous les timestamps d'origine (premier + dernier)</li><li>• Le message Oracle complet (un échantillon par groupe)</li><li>• Sévérité prioritaire (worst severity, jamais majoritaire)</li><li>• Compteur d'occurrences exact</li></ul></div></div><div><p class="gp"><strong>Exemple concret : </strong>un alert.log avec 213 lignes brutes sur 24 h peut être présenté sous forme de 39 cards uniques (ex. ORA-01555 × 87 occurrences, ORA-12541 × 24, DIAG-LONG·CHECKPOINT × 102, etc.). Vous voyez immédiatement les 3 problèmes récurrents au lieu de scroller dans 213 lignes répétitives.</p></div><div class="mt3"><p class="gp"><strong>Bénéfice DBA : </strong>le DBA passe de l'analyse manuelle d'un fichier texte brut (chronophage, sujet à l'oubli) à une vue priorisée par sévérité et fréquence. Le bandeau Vue d'ensemble explique cette transformation et renvoie vers cette section Aide pour le détail méthodologique.</p></div></div>`,
    why: `<p class="gp">Ignorer les alertes Oracle peut entraîner des pannes de production coûteuses et des pertes de données irréversibles.</p><div class="sy3"><div><p class="gp strong c-red">Erreur ORA-00600 : Erreur Interne Oracle</p><p class="gp">Bug noyau Oracle ou corruption mémoire, fichiers trace générés automatiquement</p><p class="gp">Corruption silencieuse possible, intervention Oracle Support obligatoire</p></div><div><p class="gp strong c-red">Erreur ORA-07445 : Crash Mémoire</p><p class="gp">Violation d'accès mémoire, processus Oracle terminé brutalement</p><p class="gp">Instance instable, risque de crash complet de la base</p></div><div><p class="gp strong c-red">Corruption de Données Non Détectée</p><p class="gp">Alertes ORA-01578, ORA-01110 ignorées = blocs corrompus non réparés</p><p class="gp">Perte de données irréversible, restauration backup obligatoire</p></div><div><p class="gp strong c-orange">Saturation Espace Non Anticipée</p><p class="gp">Alertes ORA-01654, ORA-01652 ignorées = tablespaces saturés</p><p class="gp">Application bloquée, INSERT/UPDATE échouent, perte de chiffre d'affaires</p></div><div><p class="gp strong c-yellow">Coût des Interventions d'Urgence</p><p class="gp">Intervention DBA nuit/weekend → 3x le coût normal, stress équipe</p><p class="gp">SLA non respectés, pénalités contractuelles, image dégradée</p></div></div><div data-slot="alert" role="alert"><div data-slot="alert-description">Une surveillance régulière des alertes Oracle permet d'identifier les problèmes naissants avant qu'ils n'impactent la production. oradbmon analyse en continu votre fichier alert.log et regroupe les alertes par sévérité prioritaire.</div></div>`,
    architecture: `<div><h4 class="gh4">Architecture du Système d'Alertes Oracle</h4><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌─────────────────────────────────────────────────────────────────────┐
│                      INSTANCE ORACLE                                 │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                  │
│  │ Processus   │  │ Processus   │  │ Sessions    │                  │
│  │ Background  │  │ Serveur     │  │ Utilisateurs│                  │
│  │ PMON, SMON  │  │ SQL Execut. │  │ Applications│                  │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘                  │
│         │                │                │                          │
│         └────────────────┼────────────────┘                          │
│                          ▼                                           │
│              ┌───────────────────────┐                               │
│              │   GÉNÉRATEUR ALERTES  │                               │
│              │   Erreurs / Warnings  │                               │
│              │   Infos / Événements  │                               │
│              └───────────┬───────────┘                               │
│                          │                                           │
└──────────────────────────┼───────────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                 ADR (Automatic Diagnostic Repository)                │
├─────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐   │
│  │   Alert.log      │  │ V$DIAG_ALERT_EXT │  │    Incidents     │   │
│  │   (texte)        │  │    (vue SQL)     │  │   (traces .trc)  │   │
│  │                  │  │                  │  │                  │   │
│  │ • Chronologique  │  │ • Structuré      │  │ • ORA-600        │   │
│  │ • Lisible        │  │ • Filtrable      │  │ • ORA-7445       │   │
│  │ • Historique     │  │ • Timestamps     │  │ • Core dumps     │   │
│  └────────┬─────────┘  └────────┬─────────┘  └──────────────────┘   │
│           │                     │                                    │
│           └──────────┬──────────┘                                    │
│                      ▼                                               │
│           ┌─────────────────────┐                                    │
│           │       DEYNAO        │                                    │
│           │ Analyse à chaque    │                                    │
│           │ lecture + Agrégation│                                    │
│           └─────────────────────┘                                    │
└─────────────────────────────────────────────────────────────────────┘</pre></div></div></div></div><div><h4 class="gh4">Explication du Schéma</h4><ul class="glist"><li><span><strong>Instance Oracle :</strong> Processus background (PMON, SMON) + processus serveur - Couche logicielle</span></li><li><span><strong>Générateur d'Alertes :</strong> Détecte erreurs, warnings et événements importants en temps réel</span></li><li><span><strong>Alert.log :</strong> Fichier texte chronologique principal - Historique complet lisible</span></li><li><span><strong>V$DIAG_ALERT_EXT :</strong> Vue SQL permettant requêtes avec filtres et timestamps</span></li><li><span><strong>Incidents :</strong> Fichiers trace (.trc) générés automatiquement lors d'erreurs graves</span></li></ul></div><div><h4 class="gh4">Chemin ADR Standard</h4><pre>$ORACLE_BASE/diag/rdbms/&lt;db_name&gt;/&lt;instance&gt;/
├── trace/
│   └── alert_&lt;instance&gt;.log  ← Fichier analysé par oradbmon
├── alert/                     ← Format XML (alertes structurées)
├── incident/                  ← Traces d'incidents graves
└── cdump/                     ← Core dumps système</pre></div><div><h4 class="gh4">Exemple de Flux d'une Alerte</h4><p class="gp c-green">Tablespace DATA saturé → Comment l'alerte est générée :</p><ol class="sy1"><li>1. Application tente INSERT → tablespace plein</li><li>2. Oracle génère erreur ORA-01654 dans le processus serveur</li><li>3. Erreur écrite dans alert.log avec timestamp précis</li><li>4. Erreur disponible dans V$DIAG_ALERT_EXT</li><li>5. <strong>oradbmon détecte et agrège automatiquement</strong></li><li>6. Score de santé mis à jour, notification possible</li></ol></div><div class="sql-block"><h5 class="sql-h5">Localiser le répertoire diagnostic</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Trouver le chemin du répertoire ADR
SELECT value AS diag_dest FROM v$diag_info WHERE name = &#x27;ADR Home&#x27;;

-- Localiser précisément l&#x27;alert.log
SELECT value AS alert_log FROM v$diag_info WHERE name = &#x27;Diag Alert&#x27;;

-- Voir les alertes des dernières 24h
SELECT originating_timestamp, message_text
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 1
ORDER BY originating_timestamp DESC;</pre></div></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Surveillance quotidienne</strong><p class="gp">Consultez le dashboard alertes chaque matin. 5 minutes suffisent pour détecter les anomalies.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Prioriser les alertes critiques</strong><p class="gp">Traitez immédiatement ORA-600, ORA-7445 et les erreurs d'espace disque. Ne jamais reporter.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Surveiller proactivement</strong><p class="gp">Consultez oradbmon plusieurs fois par jour en période critique. Le score de santé donne une vue instantanée de l'état global.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Nettoyer régulièrement les logs</strong><p class="gp">Utilisez ADRCI pour purger les anciens logs (&gt; 30 jours). Un alert.log trop volumineux ralentit l'analyse.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Documenter les incidents</strong><p class="gp">Créez un registre des incidents résolus avec les solutions appliquées. Base de connaissances pour l'équipe.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Analyser les tendances</strong><p class="gp">Une erreur récurrente indique un problème systémique. Cherchez la cause racine plutôt que de traiter les symptômes.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Escalader au bon moment</strong><p class="gp">N'hésitez pas à contacter Oracle Support pour ORA-600/7445 ou corruption. Garder les traces d'incident.</p></div></li></ul>`,
    commands: `<div class="sy6"><div><h4 class="gh4 c-blue">Consultation</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Alertes des dernières 24h</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT originating_timestamp AS timestamp, message_text, message_level
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 1
ORDER BY originating_timestamp DESC;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Alertes de la semaine</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT TO_CHAR(originating_timestamp, &#x27;YYYY-MM-DD&#x27;) AS jour,
       message_level, COUNT(*) AS nb_alertes
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 7
GROUP BY TO_CHAR(originating_timestamp, &#x27;YYYY-MM-DD&#x27;), message_level
ORDER BY jour DESC, message_level;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Recherche par mot-clé</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT originating_timestamp, message_text
FROM v$diag_alert_ext
WHERE UPPER(message_text) LIKE UPPER(&#x27;%&amp;mot_cle%&#x27;)
ORDER BY originating_timestamp DESC
FETCH FIRST 50 ROWS ONLY;
-- FETCH FIRST nécessite Oracle 12c+ (sur 11g : remplacer par ROWNUM)</pre></div></div></div></div></div><div><h4 class="gh4 c-purple">Diagnostic</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Erreurs critiques (ORA-600, ORA-7445)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT originating_timestamp, message_text
FROM v$diag_alert_ext
WHERE message_text LIKE &#x27;%ORA-00600%&#x27;
   OR message_text LIKE &#x27;%ORA-07445%&#x27;
ORDER BY originating_timestamp DESC
FETCH FIRST 20 ROWS ONLY;
-- FETCH FIRST nécessite Oracle 12c+ (sur 11g : remplacer par ROWNUM)</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Alertes d'espace disque</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT originating_timestamp, message_text
FROM v$diag_alert_ext
WHERE message_text LIKE &#x27;%ORA-01654%&#x27;  -- Impossible d&#x27;étendre
   OR message_text LIKE &#x27;%ORA-01653%&#x27;  -- Impossible d&#x27;allouer
   OR message_text LIKE &#x27;%ORA-01652%&#x27;  -- Segment TEMP
ORDER BY originating_timestamp DESC;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Incidents ADR</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT p.problem_key, p.firstinc_time, p.lastinc_time,
       (SELECT COUNT(*) FROM v$diag_incident i
         WHERE i.problem_id = p.problem_id) AS occurrences
FROM v$diag_problem p
ORDER BY p.lastinc_time DESC;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Localiser le répertoire ADR</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, value FROM v$diag_info
WHERE name IN (&#x27;ADR Home&#x27;, &#x27;Diag Alert&#x27;, &#x27;Diag Trace&#x27;);</pre></div></div></div></div></div><div><h4 class="gh4 c-green">Analyse et Statistiques</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Top erreurs par code ORA</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT REGEXP_SUBSTR(message_text, &#x27;ORA-[0-9]+&#x27;) AS error_code,
       COUNT(*) AS occurrences,
       MIN(originating_timestamp) AS first_seen,
       MAX(originating_timestamp) AS last_seen
FROM v$diag_alert_ext
WHERE message_text LIKE &#x27;%ORA-%&#x27;
  AND originating_timestamp &gt; SYSDATE - 30
GROUP BY REGEXP_SUBSTR(message_text, &#x27;ORA-[0-9]+&#x27;)
ORDER BY occurrences DESC
FETCH FIRST 15 ROWS ONLY;
-- FETCH FIRST nécessite Oracle 12c+ (sur 11g : remplacer par ROWNUM)</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Répartition horaire</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT TO_CHAR(originating_timestamp, &#x27;HH24&#x27;) AS heure,
       COUNT(*) AS nb_alertes
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 7
  AND message_text LIKE &#x27;%ORA-%&#x27;
GROUP BY TO_CHAR(originating_timestamp, &#x27;HH24&#x27;)
ORDER BY heure;</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Tendance mensuelle</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT TO_CHAR(originating_timestamp, &#x27;YYYY-MM&#x27;) AS mois,
       COUNT(*) AS total_alertes,
       SUM(CASE WHEN message_text LIKE &#x27;%ORA-006%&#x27; THEN 1 ELSE 0 END) AS critiques
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; ADD_MONTHS(SYSDATE, -6)
GROUP BY TO_CHAR(originating_timestamp, &#x27;YYYY-MM&#x27;)
ORDER BY mois DESC;</pre></div></div></div></div></div><div><h4 class="gh4 c-orange">Maintenance et Nettoyage</h4><div class="sy3"><div><div class="sql-block"><h5 class="sql-h5">Taille de l'alert.log</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT value AS alert_log_path FROM v$diag_info WHERE name = &#x27;Diag Alert&#x27;;
-- En shell Linux : ls -lh &lt;chemin&gt;/alert_*.log
-- En shell Windows : dir &lt;chemin&gt;\\alert_*.log</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Purge avec ADRCI</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Exécuter en shell (pas en SQL)
adrci
&gt; show homes                          -- Lister les destinations
&gt; set home &lt;diag_dest&gt;                -- Sélectionner la base
&gt; purge -age 43200 -type alert        -- Purger alertes &gt; 30 jours
&gt; purge -age 10080 -type incident     -- Purger incidents &gt; 7 jours</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Consultation ADRCI</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Exécuter en shell
adrci
&gt; show alert -tail 100                -- 100 dernières lignes
&gt; show alert -p &quot;message_text like &#x27;%ORA-600%&#x27;&quot;  -- Filtrer
&gt; show problem                        -- Voir les incidents</pre></div></div></div><div><div class="sql-block"><h5 class="sql-h5">Rotation manuelle</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Important : ce dashboard lit log.xml (V$DIAG_ALERT_EXT), pas alert_&lt;inst&gt;.log — renommer le fichier texte ne purge PAS log.xml
-- Méthode recommandée (Linux et Windows) : purge ADRCI, qui traite aussi log.xml
adrci
&gt; set home &lt;diag_dest&gt;
&gt; purge -age 43200 -type alert
-- Le fichier texte alert_&lt;inst&gt;.log peut ensuite être archivé : Linux -&gt; mv, Windows -&gt; ren/move (mv n&#x27;existe pas sous Windows) ; Oracle recrée le fichier automatiquement</pre></div></div></div></div></div><div><h4 class="gh4">Base de connaissance Oracle intégrée (~200 codes)</h4><p class="gp c-indigo">Plutôt que de chercher la requête SQL adaptée à chaque code ORA dans la documentation Oracle, oradbmon intègre une base de connaissance enrichie d'environ 200 codes Oracle critiques avec, pour chacun :</p><ul class="glist"><li>• Causes possibles vérifiées contre la documentation Oracle officielle</li><li>• Étapes de diagnostic numérotées (commandes SQL prêtes à copier)</li><li>• Lien direct vers la page officielle docs.oracle.com correspondante</li><li>• Métadonnées prérequis (SYSDBA requis, durée estimée, version Oracle minimale)</li></ul><div><p class="gp"><strong>Où l'utiliser : </strong>consultez l'onglet Actions Recommandées du Module Alertes pour voir les scripts SQL pré-rédigés appliqués automatiquement aux alertes détectées dans votre instance. Vous évitez ainsi de réinventer chaque requête de diagnostic.</p></div></div></div>`,
    strategies: `<div class="gcard teal"><h4 class="gh4">PME / Collectivités</h4><p class="gp note">1-5 bases Oracle, équipe IT réduite</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• Surveillance quotidienne via oradbmon (5 min/jour)</li><li>• Alertes email pour erreurs critiques uniquement</li><li>• Nettoyage mensuel des logs via ADRCI</li><li>• Documentation des incidents majeurs</li><li>• Contrat support Oracle à la demande</li><li>• Rétention des logs : 30-60 jours</li></ul><p class="gp">Exemple de configuration :</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérification hebdomadaire recommandée
-- 1. Compter les erreurs critiques (ORA-600, ORA-7445)
SELECT COUNT(*) AS erreurs_critiques
FROM v$diag_alert_ext
WHERE (message_text LIKE &#x27;%ORA-00600%&#x27;
    OR message_text LIKE &#x27;%ORA-07445%&#x27;)
  AND originating_timestamp &gt; SYSDATE - 7;

-- 2. Alertes d&#x27;espace des 7 derniers jours
SELECT COUNT(*) AS alertes_espace
FROM v$diag_alert_ext
WHERE message_text LIKE &#x27;%ORA-0165%&#x27;
  AND originating_timestamp &gt; SYSDATE - 7;</pre></div></div></div><div class="gcard indigo"><h4 class="gh4">Enterprise / Production</h4><p class="gp note">10+ bases, équipe DBA dédiée, SLA exigeants</p><p class="gp strong c-indigo">Configuration recommandée :</p><ul class="glist"><li>• Surveillance continue 24/7 avec alertes automatiques</li><li>• Intégration SIEM/monitoring externe si nécessaire</li><li>• Rotation automatique des logs (&lt; 15 jours)</li><li>• Procédures d'escalade documentées (L1→L2→L3)</li><li>• Contrat Oracle Premier Support actif</li><li>• Revue quotidienne des tendances par le DBA</li><li>• Corrélation avec métriques performance</li></ul><p class="gp">Exemple de configuration :</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Surveillance périodique (intégrer dans un job schedulé)
-- Exécuter toutes les 5 minutes
SELECT originating_timestamp, message_level,
       SUBSTR(message_text, 1, 200) AS message_resume
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 5/(24*60)
  AND message_text LIKE &#x27;%ORA-%&#x27;
ORDER BY originating_timestamp DESC;

-- Statistiques pour tableau de bord quotidien
SELECT TO_CHAR(originating_timestamp, &#x27;HH24&#x27;) AS heure,
       COUNT(*) AS nb_alertes
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 1
GROUP BY TO_CHAR(originating_timestamp, &#x27;HH24&#x27;);</pre></div></div></div><div><h4 class="gh4">Source de données : V$DIAG_ALERT_EXT vs fichier alert.log</h4><p class="gp c-cyan">oradbmon privilégie 2 modes de collecte selon la disponibilité Oracle, sans rien perdre des fonctionnalités d'analyse :</p><div class="mb3"><div><p class="gp strong c-cyan">Mode 1 : Vue Oracle live (recommandé)</p><ul class="glist"><li>• <strong>V$DIAG_ALERT_EXT</strong> : vue Oracle native (ADR, 11g+)</li><li>• Requêtes SQL filtrables (timestamps, niveaux, codes)</li><li>• Aucun accès filesystem requis</li><li>• Privilège minimum : SELECT sur V$DIAG_ALERT_EXT</li></ul></div><div><p class="gp strong c-cyan">Mode 2 : Fallback fichier alert.log</p><ul class="glist"><li>• Activé automatiquement si V$ indisponible</li><li>• Lecture directe du fichier texte alert.log</li><li>• Causes courantes : permissions, ADR off, vue manquante</li><li>• Toutes les fonctionnalités d'analyse sont préservées</li></ul></div></div><p class="gp note">Le bandeau de l'onglet Vue d'ensemble indique la source active en cours. L'onglet Configuration affiche le détail technique (chemin alert.log, droits effectifs, etc.).</p></div>`,
    urgencies: `<div><h5 class="gh5">ORA-00600 / ORA-07445 - Erreur Interne Oracle</h5><p class="gp c-red">Bug interne du noyau Oracle. Contacter Oracle Support immédiatement.</p><ol class="sy1 mb3"><li>Capturer l'erreur complète (screenshot + copie texte)</li><li>Noter heure exacte, requête en cours, utilisateur</li><li>Vérifier les fichiers trace dans ADR</li><li>Contacter Oracle Support (SR prioritaire)</li><li><strong>NE PAS redémarrer</strong> sans accord Oracle</li></ol><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Localiser les erreurs et fichiers trace
SELECT originating_timestamp, message_text
FROM v$diag_alert_ext
WHERE message_text LIKE &#x27;%ORA-00600%&#x27; OR message_text LIKE &#x27;%ORA-07445%&#x27;
ORDER BY originating_timestamp DESC FETCH FIRST 5 ROWS ONLY;
-- FETCH FIRST nécessite Oracle 12c+ (sur 11g : remplacer par ROWNUM)</pre></div></div><p class="gp note">Prévention : Appliquer les patchs Oracle (PSU/RU) régulièrement.</p></div><div><h5 class="gh5">ORA-01654 / ORA-01652 - Tablespace Saturé</h5><p class="gp c-orange">Espace insuffisant dans un tablespace. Bloque les écritures.</p><ol class="sy1 mb3"><li>Identifier le tablespace concerné dans l'erreur</li><li>Vérifier l'espace disque disponible sur le serveur</li><li>Activer AUTOEXTEND ou ajouter un datafile</li><li>Consulter l'écran Capacité de oradbmon pour le détail</li></ol><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Diagnostic rapide du tablespace
SELECT tablespace_name, file_name, ROUND(bytes/1024/1024) AS size_mb, autoextensible
FROM dba_data_files WHERE tablespace_name = &#x27;&amp;tablespace_concerne&#x27;;

-- Solution rapide : activer AUTOEXTEND (valeurs exemples, à adapter)
-- MAXSIZE limité par la taille de bloc : 32G suppose des blocs 8K (ORA-03206 sur blocs 2K/4K)
-- AUTOEXTEND peut remplir le disque : surveiller l&#x27;espace du volume
ALTER DATABASE DATAFILE &#x27;&amp;chemin&#x27; AUTOEXTEND ON NEXT 100M MAXSIZE 32G;</pre></div></div><p class="gp note">Prévention : Activer AUTOEXTEND sur tous tablespaces critiques.</p></div><div><h5 class="gh5">TNS-12154 / TNS-12514 - Connexion Impossible</h5><p class="gp c-purple">Le client ne peut pas atteindre la base de données.</p><ol class="sy1 mb3"><li>Vérifier que l'instance Oracle est démarrée</li><li>Tester la connectivité réseau (ping, telnet port 1521)</li><li>Vérifier le listener : <code>lsnrctl status</code></li><li>Redémarrer si nécessaire : <code>lsnrctl stop/start</code></li></ol><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier l&#x27;état de l&#x27;instance et des services
SELECT status, instance_name FROM v$instance;
SELECT name, network_name FROM v$services;

-- En shell : lsnrctl status | lsnrctl services</pre></div></div><p class="gp note">Prévention : Configurer le listener en démarrage automatique.</p><p class="gp">Une fois connecté, surveillez la stabilité avec oradbmon pour repérer tôt les signaux de récidive.</p></div><div><h5 class="gh5">Alertes massives détectées (pic d'occurrences en 24 h)</h5><p class="gp c-yellow">Le compteur Vue d'ensemble affiche soudainement plusieurs centaines d'alertes. Workflow recommandé sans paniquer :</p><ol class="sy2 mb3"><li><strong>Vue d'ensemble : </strong>vérifier les KPI critiques/avertissements/info. Si le pic concerne uniquement les INFO (ex. checkpoint, archive log switch), aucune action immédiate.</li><li><strong>Analyse détaillée : </strong>filtrer par sévérité (CRITIQUE / AVERTISSEMENT) pour identifier le ou les codes Oracle responsables du pic — la sévérité prioritaire (worst severity) écarte le bruit informatif.</li><li><strong>Actions Recommandées : </strong>consulter le script SQL de diagnostic adapté au code Oracle dominant identifié, copier la requête et l'exécuter en SQL*Plus pour diagnostic.</li><li><strong>Configuration : </strong>vérifier que l'analyseur oradbmon est bien sur l'instance correcte (Indicator 1 : source de données active V$DIAG_ALERT_EXT ou alert.log).</li><li><strong>Aide (cette section) : </strong>consulter le glossaire si un code Oracle est inconnu, ou la section 'Comment oradbmon simplifie l'analyse' (Qu'est-ce qu'une alerte) pour comprendre l'agrégation.</li></ol><p class="gp note">Prévention : programmer une revue hebdomadaire des tendances dans l'onglet Analyse détaillée (vue chronologique 7j ou 30j) pour détecter les dégradations progressives avant qu'elles ne deviennent massives.</p></div>`,
    decision_tree: `<div><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                    ┌─────────────────────────────┐
                    │   NOUVELLE ALERTE DÉTECTÉE   │
                    └──────────────┬──────────────┘
                                   │
                                   ▼
                         ┌─────────────────┐
                         │ Type de code ?  │
                         └─────────────────┘
              ┌────────────┬────────┴────────┬────────────┐
              │            │                 │            │
              ▼            ▼                 ▼            ▼
        ┌──────────┐ ┌──────────┐    ┌──────────┐ ┌──────────┐
        │ ORA-600  │ │ ORA-xxxx │    │ TNS-xxxx │ │  DIAG-   │
        │ ORA-7445 │ │ (autre)  │    │ (réseau) │ │   INFO   │
        └────┬─────┘ └────┬─────┘    └────┬─────┘ └────┬─────┘
             │            │               │            │
             ▼            ▼               ▼            ▼
        ┌──────────┐ ┌──────────┐    ┌──────────┐ ┌──────────┐
        │ 🔴 STOP  │ │ Évaluer  │    │ Vérifier │ │ ✅ Log   │
        │ Oracle   │ │ impact   │    │ listener │ │ routine  │
        │ Support  │ │ métier   │    │ + réseau │ │ (ignorer)│
        └────┬─────┘ └────┬─────┘    └────┬─────┘ └──────────┘
             │            │               │
             │      ┌─────┴─────┐         │
             │      ▼           ▼         │
             │ ┌────────┐ ┌────────┐      │
             │ │Bloquant│ │Non-    │      │
             │ │?  OUI  │ │bloquant│      │
             │ └───┬────┘ └───┬────┘      │
             │     │          │           │
             ▼     ▼          ▼           ▼
        ┌─────────────────────────────────────────┐
        │           DOCUMENTER L&#x27;INCIDENT         │
        │      Date, cause, action, résolution    │
        └─────────────────────────────────────────┘</pre></div></div></div></div><div><h5 class="gh5">Critères de Priorisation</h5><ul class="glist"><li>├─ <strong>ORA-600 / ORA-7445</strong> = TOUJOURS critique (bug Oracle interne)</li><li>├─ <strong>ORA-01652 / ORA-01654</strong> = Critique si tablespace SYSTEM ou UNDO</li><li>├─ <strong>TNS-xxxx</strong> = Critique si connexion impossible &gt; 5 min</li><li>└─ <strong>DIAG-INFO</strong> = Information, surveillance routine</li></ul></div><div class="sy3"><div class="gcard red"><div class="mb2"><span>Action IMMÉDIATE si :</span></div><ul class="glist"><li>• ORA-600 ou ORA-7445 détecté</li><li>• Tablespace SYSTEM/UNDO saturé</li><li>• Instance crash (base down)</li><li>• Corruption de données suspectée</li></ul><p class="gp strong">Délai max : 1 heure</p></div><div class="gcard yellow"><div class="mb2"><span>Investigation RAPIDE si :</span></div><ul class="glist"><li>• Tablespace DATA &gt; 90% utilisé</li><li>• Erreurs récurrentes (même code)</li><li>• Performance dégradée signalée</li><li>• Alertes espace disque</li></ul><p class="gp strong">Délai max : 24 heures</p></div><div class="gcard blue"><div class="mb2"><span>Surveillance ROUTINE si :</span></div><ul class="glist"><li>• Messages informatifs (DIAG)</li><li>• Démarrage/arrêt normal</li><li>• Checkpoint completed</li><li>• Archive log switch</li></ul><p class="gp strong">Revue : Hebdomadaire</p></div></div>`,
    verify: `<div class="sql-block"><h5 class="sql-h5">Compter les alertes par période</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Alertes des dernières 24h par sévérité
SELECT
  CASE
    WHEN message_text LIKE &#x27;%ORA-006%&#x27; OR message_text LIKE &#x27;%ORA-074%&#x27; THEN &#x27;CRITIQUE&#x27;
    WHEN message_text LIKE &#x27;%ORA-%&#x27; THEN &#x27;WARNING&#x27;
    ELSE &#x27;INFO&#x27;
  END AS severite,
  COUNT(*) AS nb_alertes
FROM v$diag_alert_ext
WHERE originating_timestamp &gt; SYSDATE - 1
GROUP BY
  CASE
    WHEN message_text LIKE &#x27;%ORA-006%&#x27; OR message_text LIKE &#x27;%ORA-074%&#x27; THEN &#x27;CRITIQUE&#x27;
    WHEN message_text LIKE &#x27;%ORA-%&#x27; THEN &#x27;WARNING&#x27;
    ELSE &#x27;INFO&#x27;
  END;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier les erreurs espace disque</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Rechercher les erreurs de tablespace plein
SELECT originating_timestamp, message_text
FROM v$diag_alert_ext
WHERE message_text LIKE &#x27;%ORA-01654%&#x27;
   OR message_text LIKE &#x27;%ORA-01652%&#x27;
   OR message_text LIKE &#x27;%unable to extend%&#x27;
ORDER BY originating_timestamp DESC
FETCH FIRST 10 ROWS ONLY;
-- FETCH FIRST nécessite Oracle 12c+ (sur 11g : remplacer par ROWNUM)</pre></div></div><div class="sql-block"><h5 class="sql-h5">Santé globale de l'instance</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Aperçu rapide de l&#x27;état de la base
SELECT
  (SELECT status FROM v$instance) AS instance_status,
  (SELECT open_mode FROM v$database) AS db_mode,
  (SELECT COUNT(*) FROM v$diag_alert_ext
   WHERE originating_timestamp &gt; SYSDATE-1
   AND message_text LIKE &#x27;%ORA-%&#x27;) AS alertes_24h
FROM dual;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir une surveillance efficace des alertes Oracle et à anticiper les problèmes.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Consulter le score de santé dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Vérifier les nouvelles alertes critiques (dernières 24h)</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Contrôler l'absence d'erreurs ORA-600/7445</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Vérifier les avertissements en attente de traitement</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Noter toute alerte inhabituelle pour investigation</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser les tendances d'alertes sur 7 jours</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Identifier les erreurs récurrentes</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Analyser les codes ORA les plus fréquents</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Vérifier le ratio alertes résolues vs en attente</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Documenter les incidents résolus</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Mettre à jour le registre des alertes</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Nettoyer les anciens logs avec ADRCI (&gt; 30 jours)</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Analyser les statistiques d'erreurs sur 30 jours</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Vérifier la politique de rétention des logs</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Revoir les procédures d'escalade</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Planifier les maintenances préventives</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Générer un rapport de santé mensuel</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Former l'équipe aux nouvelles alertes rencontrées</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Automatisez la surveillance avec des scripts de monitoring</li><li>Documentez chaque incident avec sa solution pour référence future</li><li>Gardez un historique des incidents et solutions</li><li>Testez régulièrement vos procédures d'urgence</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>oradbmon automatise la majorité de ces vérifications. Le score de santé agrège toutes les métriques importantes, et les alertes sont regroupées intelligemment pour faciliter votre analyse quotidienne.</p></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Comment améliorer mon score de santé ?</p><p class="gp">Résolvez les alertes critiques et avertissements récents. Les alertes anciennes (&gt; 30 jours) peuvent être nettoyées avec ADRCI si elles sont résolues.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Où trouver le fichier alert.log ?</p><p class="gp">Exécutez : SELECT value FROM v$diag_info WHERE name = 'Diag Alert'; Typiquement dans $ORACLE_BASE/diag/rdbms/&lt;db&gt;/&lt;instance&gt;/trace/</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Dois-je m'inquiéter des anciennes alertes ?</p><p class="gp">Non, si elles sont résolues. Concentrez-vous sur les alertes récentes (&lt; 7 jours). Les anciennes alertes indiquent l'historique, pas l'état actuel.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Comment nettoyer les vieux logs ?</p><p class="gp">Utilisez ADRCI: adrci exec="purge -age 43200 -type alert" pour supprimer les logs de plus de 30 jours. C'est la méthode officielle Oracle.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Que faire si je ne comprends pas une erreur ?</p><p class="gp">Recherchez le code ORA-xxxxx sur My Oracle Support ou Google. oradbmon fournit aussi des recommandations pour les erreurs courantes.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Les données sont-elles envoyées vers le cloud ?</p><p class="gp">Non, oradbmon fonctionne 100% localement. Aucune donnée n'est envoyée vers l'extérieur. Parfait pour les environnements sensibles (santé, collectivités).</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Quand contacter Oracle Support ?</p><p class="gp">Pour les erreurs ORA-600, ORA-7445, corruption de données, ou problèmes non résolus après investigation. Gardez toujours les traces d'incident.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Pourquoi 213 alertes dans alert.log mais seulement 39 dans oradbmon ?</p><p class="gp">oradbmon conserve l'essentiel : il regroupe les alertes identiques (même code Oracle ou même type de message DIAG-LONG) en cards uniques avec un compteur d'occurrences. Exemple : 87 occurrences de ORA-01555 apparaissent comme une seule card "ORA-01555 × 87" au lieu de 87 lignes répétitives. La première et la dernière occurrence, le message représentatif complet et le compteur exact sont conservés. La sévérité affichée est toujours la PIRE observée dans le groupe (worst severity), pas la majoritaire — un groupe contenant 100 info + 3 critiques s'affiche en CRITIQUE pour ne jamais masquer une erreur grave minoritaire. Voir la section "Comment oradbmon simplifie l'analyse" (onglet Vue d'ensemble → tooltip ⓘ → lien Aide) pour le détail méthodologique.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Comment naviguer rapidement d'une alerte vers son script SQL ?</p><p class="gp">Workflow cross-tabs intégré : 1) Onglet Vue d'ensemble ou Analyse détaillée → cliquer sur une card d'alerte ouvre la Modal alerte. 2) Dans la Modal, cliquer sur le bouton 'Voir l'action recommandée' : oradbmon ouvre l'onglet Actions Recommandées avec un filtre déjà appliqué sur la card correspondante. 3) Pour les codes DIAG-LONG, le filtre cible la sous-catégorie précise (composite key DIAG-LONG::TNS_NETWORK, DIAG-LONG::CHECKPOINT, etc.) — vous n'avez qu'une seule card à examiner, pas toutes les cards DIAG-LONG. 4) Copier le script SQL via le bouton dédié et l'exécuter en SQL*Plus pour diagnostic ou correction.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">L'onglet Configuration indique-t-il la même source de données que celle utilisée pour l'analyse ?</p><p class="gp">Oui : la valeur de la 'Source de données active' affichée dans l'onglet Configuration (Indicator 1) est celle effectivement utilisée par tous les onglets internes du Module Alertes (Vue d'ensemble, Analyse détaillée, Actions Recommandées). Si Configuration indique 'V$DIAG_ALERT_EXT' = la vue Oracle live est interrogée. Si Configuration indique 'Fichier alert.log' = oradbmon lit le fichier texte directement (vue V$ inaccessible). Les onglets lisent le même payload backend (source de vérité unique). Si vous observez une divergence apparente, rafraîchissez la session ou consultez les logs serveur.</p></div></div></div>`,
  },
  security: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">DBA_USERS</p><p class="gterm-d">Vue dictionnaire listant tous les comptes Oracle : username, status (OPEN/LOCKED/EXPIRED), profile, default tablespace. Source principale de l'onglet Utilisateurs. Chaque compte a un statut et un profil de sécurité associé.</p></div><div class="gterm-card"><p class="gterm-t">DBA_SYS_PRIVS</p><p class="gterm-d">Vue dictionnaire des privilèges système accordés directement aux utilisateurs (CREATE SESSION, ALTER SYSTEM, DROP ANY TABLE...). Les privilèges ANY et GRANT ANY sont considérés à haut risque par oradbmon.</p></div><div class="gterm-card"><p class="gterm-t">DBA_ROLE_PRIVS</p><p class="gterm-d">Vue dictionnaire des rôles accordés aux utilisateurs. Les rôles critiques (DBA, IMP_FULL_DATABASE, EXP_FULL_DATABASE) cumulent des dizaines de privilèges système et constituent un vecteur de risque majeur.</p></div><div class="gterm-card"><p class="gterm-t">AUDIT_TRAIL</p><p class="gterm-d">Paramètre d'instance contrôlant l'audit traditionnel Oracle. Valeurs : NONE (désactivé), DB (table SYS.AUD$), DB,EXTENDED (avec texte SQL), OS (fichiers). Sur Oracle 12c+, coexiste avec l'Unified Audit.</p></div><div class="gterm-card"><p class="gterm-t">UNIFIED AUDIT</p><p class="gterm-d">Système d'audit unifié Oracle 12c+ centralisant tous les événements dans UNIFIED_AUDIT_TRAIL. Activé via des politiques (AUDIT POLICY). ORA_LOGON_FAILURES et ORA_SECURECONFIG sont les politiques pré-définies par Oracle.</p></div><div class="gterm-card"><p class="gterm-t">DBA_PROFILES / PROFILE</p><p class="gterm-d">Profil Oracle regroupant les limites de ressources et de mot de passe. Le profil DEFAULT s'applique à tous les comptes sauf configuration contraire. PASSWORD_VERIFY_FUNCTION et FAILED_LOGIN_ATTEMPTS sont les paramètres clés.</p></div><div class="gterm-card"><p class="gterm-t">PASSWORD_VERIFY_FUNCTION</p><p class="gterm-d">Fonction PL/SQL validant la complexité des mots de passe (longueur, caractères spéciaux, historique). Si NULL sur le profil DEFAULT, aucune vérification de complexité n'est appliquée — risque majeur de mots de passe faibles.</p></div><div class="gterm-card"><p class="gterm-t">FAILED_LOGIN_ATTEMPTS</p><p class="gterm-d">Paramètre de profil définissant le nombre de tentatives de connexion échouées avant verrouillage automatique du compte. Oracle recommande 5. La valeur UNLIMITED désactive la protection contre le brute force.</p></div><div class="gterm-card"><p class="gterm-t">GRANT / REVOKE</p><p class="gterm-d">Commandes SQL pour accorder ou retirer des privilèges et rôles. GRANT accorde (GRANT DBA TO user), REVOKE retire (REVOKE DBA FROM user). Le principe du moindre privilège impose de n'accorder que le strict nécessaire.</p></div><div class="gterm-card"><p class="gterm-t">PUBLIC GRANTS</p><p class="gterm-d">Privilèges accordés au pseudo-utilisateur PUBLIC — automatiquement hérités par TOUS les comptes de la base. Les EXECUTE sur UTL_FILE, UTL_HTTP, DBMS_SQL accordés à PUBLIC sont des vecteurs d'escalade de privilèges.</p></div><div class="gterm-card"><p class="gterm-t">LAST_LOGIN (12c+)</p><p class="gterm-d">Colonne DBA_USERS disponible à partir d'Oracle 12c traçant la dernière connexion réussie. Permet d'identifier les comptes inactifs. Non disponible sur Oracle 11g — oradbmon affiche alors « Non suivi » et ne pénalise pas les comptes dormants (mesure non disponible).</p></div><div class="gterm-card"><p class="gterm-t">ORA_LOGON_FAILURES</p><p class="gterm-d">Politique Unified Audit pré-définie par Oracle traçant les tentatives de connexion échouées. Sur Oracle 19c, AUDIT SESSION seul est un no-op en Unified Audit — cette politique est la méthode recommandée pour tracer les échecs.</p></div></div>`,
    what: `<div class="sy4"><p class="gp">La sécurité Oracle repose sur trois piliers fondamentaux (AAA) : Authentification (qui se connecte ?), Autorisation (que peut-il faire ?) et Audit (que fait-il réellement ?). oradbmon analyse ces trois dimensions pour calculer le score de sécurité.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Authentification — Contrôler les accès</h5><p class="gp">Oracle vérifie l'identité via des mots de passe (profils DBA_PROFILES), des certificats ou Kerberos. Le profil DEFAULT s'applique à tous les comptes sauf exception. Un mot de passe sans vérification de complexité (PASSWORD_VERIFY_FUNCTION=NULL) est la faille la plus courante.</p></div><div class="ginfo green"><h5 class="gh5">Autorisation — Le moindre privilège</h5><p class="gp">Chaque compte dispose de privilèges directs (DBA_SYS_PRIVS) et de rôles (DBA_ROLE_PRIVS). Le rôle DBA cumule plus de 200 privilèges système. Le principe du moindre privilège exige de n'accorder que le strict nécessaire — un compte applicatif ne devrait jamais avoir DBA.</p></div><div class="ginfo amber"><h5 class="gh5">Audit — Tracer les actions</h5><p class="gp">L'audit enregistre les événements de sécurité : connexions, échecs, modifications de privilèges, accès aux données sensibles. Oracle 12c+ propose l'Unified Audit (UNIFIED_AUDIT_TRAIL) qui centralise tous les événements. Sans audit actif, aucune investigation post-incident n'est possible.</p></div></div></div>`,
    why: `<div class="sy3"><div class="ginfo red"><h5 class="gh5">Fuite de données — Impact irréversible</h5><p class="gp">Une base Oracle mal sécurisée expose l'organisation à des fuites de données massives. Les conséquences sont multiples et souvent irréversibles :</p><ul class="glist"><li>• Exfiltration de données personnelles (RGPD : amendes jusqu'à 4% du CA mondial)</li><li>• Vol de propriété intellectuelle et secrets commerciaux</li><li>• Perte de confiance clients et atteinte à la réputation</li></ul></div><div class="ginfo orange"><h5 class="gh5">Conformité réglementaire — RGPD, SOX, PCI-DSS</h5><p class="gp">Les réglementations imposent des contrôles d'accès stricts, un audit des actions sensibles et la traçabilité complète. Une base sans aucune traçabilité (ni audit_trail, ni politique Unified Audit) s'écarte des normes de sécurité courantes. oradbmon détecte automatiquement ces lacunes dans l'onglet Constats.</p></div><div class="ginfo yellow"><h5 class="gh5">Continuité d'activité — Risque opérationnel</h5><p class="gp">Un compte compromis avec le rôle DBA peut supprimer des tablespaces, modifier des données critiques ou verrouiller tous les accès. Sans audit, l'origine et l'étendue de l'attaque sont impossibles à déterminer, prolongeant le temps de reprise (RTO).</p></div></div>`,
    architecture: `<p class="gp">Architecture en couches de la sécurité Oracle — chaque couche est analysée par oradbmon :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌─────────────────────────────────────────────────────────────┐
│                    CONNEXION CLIENT                         │
│              (SQL*Plus, Application, JDBC)                   │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  COUCHE 1 — AUTHENTIFICATION                                │
│  ┌─────────────────┐  ┌──────────────────┐                  │
│  │   DBA_USERS     │  │   DBA_PROFILES   │                  │
│  │  status: OPEN/  │  │  PASSWORD_VERIFY │                  │
│  │  LOCKED/EXPIRED │  │  FAILED_LOGIN_   │                  │
│  │  profile: xxx   │  │  ATTEMPTS        │                  │
│  └─────────────────┘  └──────────────────┘                  │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  COUCHE 2 — AUTORISATION                                    │
│  ┌─────────────────┐  ┌──────────────────┐                  │
│  │ DBA_SYS_PRIVS   │  │ DBA_ROLE_PRIVS   │                  │
│  │ Privilèges      │  │ Rôles : DBA,     │                  │
│  │ directs          │  │ CONNECT,         │                  │
│  │ (ALTER SYSTEM,  │  │ RESOURCE...      │                  │
│  │  DROP ANY...)   │  │                  │                  │
│  └─────────────────┘  └──────────────────┘                  │
│  ┌─────────────────────────────────────────┐                │
│  │ DBA_TAB_PRIVS (grants PUBLIC)           │                │
│  │ Exécution sur UTL_FILE, UTL_HTTP...     │                │
│  └─────────────────────────────────────────┘                │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  COUCHE 3 — AUDIT                                           │
│  ┌───────────────────────┐  ┌─────────────────────────┐     │
│  │ Audit traditionnel    │  │ Unified Audit (12c+)    │     │
│  │ AUDIT_TRAIL = DB      │  │ UNIFIED_AUDIT_TRAIL     │     │
│  │ DBA_AUDIT_TRAIL       │  │ Politiques : ORA_LOGON  │     │
│  │ DBA_STMT_AUDIT_OPTS   │  │ _FAILURES, ORA_SECURE   │     │
│  │                       │  │ CONFIG...               │     │
│  └───────────────────────┘  └─────────────────────────┘     │
└─────────────────────────────────────────────────────────────┘</pre></div></div></div><div><div><h5 class="gh5">Vues analysées par oradbmon</h5><p class="gp">DBA_USERS, DBA_SYS_PRIVS, DBA_ROLE_PRIVS, DBA_PROFILES, DBA_TAB_PRIVS, DBA_AUDIT_TRAIL, UNIFIED_AUDIT_TRAIL, V$PARAMETER, DBA_USERS_WITH_DEFPWD</p></div><div><h5 class="gh5">Score de sécurité (100 pts)</h5><p class="gp">Hygiène des comptes (30 pts) + Audit (25 pts) + Politique MDP (25 pts) + Comptes à pouvoir élevé (20 pts). Les grants PUBLIC dangereux retirent jusqu'à 5 pts à la composante privilèges ; les connexions échouées sont informatives (0 pt).</p></div></div>`,
    best_practices: `<div><h4 class="gh4">Règles fondamentales (toute organisation)</h4><div class="sy2"><div><p class="gp">Activer PASSWORD_VERIFY_FUNCTION sur le profil DEFAULT — protège tous les comptes existants et futurs</p></div><div><p class="gp">Configurer FAILED_LOGIN_ATTEMPTS = 5 — verrouillage automatique après 5 échecs (protection brute force)</p></div><div><p class="gp">Verrouiller les comptes Oracle système inutilisés (SCOTT, HR, DBSNMP si non utilisé)</p></div><div><p class="gp">Ne jamais accorder le rôle DBA aux comptes applicatifs — utiliser des rôles personnalisés</p></div><div><p class="gp">Activer l'audit des connexions : AUDIT SESSION (traditionnel) ou politique ORA_LOGON_FAILURES (Unified)</p></div><div><p class="gp">Révoquer les EXECUTE sur UTL_FILE, UTL_HTTP, DBMS_SQL accordés à PUBLIC</p></div><div><p class="gp">Réviser les privilèges et rôles au minimum tous les trimestres</p></div></div></div><div><h4 class="gh4">Grandes entreprises et conformité</h4><div class="sy2"><div><p class="gp">Implémenter Oracle Database Vault pour isoler les schémas sensibles (DBA ne peut pas lire les données métier)</p></div><div><p class="gp">Activer Oracle Audit Vault pour centraliser et archiver les traces d'audit multi-bases</p></div><div><p class="gp">Configurer Transparent Data Encryption (TDE) pour les tablespaces contenant des données personnelles</p></div><div><p class="gp">Mettre en place Oracle Label Security (OLS) pour le contrôle d'accès par classification</p></div></div></div>`,
    commands: `<div class="sql-block"><h5 class="sql-h5">Lister les comptes actifs et leur profil</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Comptes OPEN avec profil, tablespace et dernière connexion
SELECT username, account_status, profile,
       default_tablespace, last_login
FROM dba_users
WHERE account_status = &#x27;OPEN&#x27;
ORDER BY username;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Identifier les comptes à pouvoir élevé</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Comptes avec rôle DBA ou privilèges critiques
SELECT grantee, granted_role, admin_option
FROM dba_role_privs
WHERE granted_role IN (&#x27;DBA&#x27;,&#x27;IMP_FULL_DATABASE&#x27;,&#x27;EXP_FULL_DATABASE&#x27;)
UNION ALL
SELECT grantee, privilege, admin_option
FROM dba_sys_privs
WHERE privilege IN (&#x27;ALTER SYSTEM&#x27;,&#x27;ALTER DATABASE&#x27;,
  &#x27;GRANT ANY PRIVILEGE&#x27;,&#x27;DROP ANY TABLE&#x27;,&#x27;DROP USER&#x27;,&#x27;CREATE USER&#x27;)
ORDER BY 1, 2;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Auditer la politique de mots de passe</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Paramètres de sécurité par profil
SELECT profile, resource_name, limit
FROM dba_profiles
WHERE resource_type = &#x27;PASSWORD&#x27;
  AND resource_name IN (&#x27;PASSWORD_VERIFY_FUNCTION&#x27;,
    &#x27;FAILED_LOGIN_ATTEMPTS&#x27;,&#x27;PASSWORD_LIFE_TIME&#x27;,
    &#x27;PASSWORD_REUSE_MAX&#x27;,&#x27;INACTIVE_ACCOUNT_TIME&#x27;)
ORDER BY profile, resource_name;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier la configuration d'audit</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Paramètres d&#x27;audit de l&#x27;instance
SELECT name, value FROM v$parameter
WHERE name IN (&#x27;audit_trail&#x27;,&#x27;audit_sys_operations&#x27;,
  &#x27;unified_audit_sga_queue_size&#x27;);

-- Politiques Unified Audit actives (12c+)
SELECT policy_name, enabled_option, entity_name
FROM audit_unified_enabled_policies
ORDER BY policy_name;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Détecter les grants PUBLIC à risque</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Privilèges EXECUTE accordés à PUBLIC sur des packages sensibles
SELECT owner, table_name, privilege, grantable
FROM dba_tab_privs
WHERE grantee = &#x27;PUBLIC&#x27;
  AND privilege = &#x27;EXECUTE&#x27;
  AND table_name IN (&#x27;UTL_FILE&#x27;,&#x27;UTL_HTTP&#x27;,&#x27;UTL_TCP&#x27;,
    &#x27;UTL_SMTP&#x27;,&#x27;DBMS_SQL&#x27;,&#x27;DBMS_RANDOM&#x27;,&#x27;DBMS_LOB&#x27;,
    &#x27;DBMS_BACKUP_RESTORE&#x27;,&#x27;DBMS_SYS_SQL&#x27;)
ORDER BY table_name;</pre></div></div>`,
    strategies: `<div><h4 class="gh4">PME / Collectivité (1-5 bases, pas de DBA dédié)</h4><div class="sy1"><p class="gp">• Priorité 1 : Activer PASSWORD_VERIFY_FUNCTION sur le profil DEFAULT</p><p class="gp">• Priorité 2 : Verrouiller les comptes système non utilisés (SCOTT, HR, MDSYS...)</p><p class="gp">• Priorité 3 : Activer ORA_LOGON_FAILURES pour tracer les tentatives échouées</p><p class="gp">• Fréquence de revue : mensuelle avec le rapport oradbmon</p></div></div><div><h4 class="gh4">Grande Entreprise (10+ bases, équipe DBA)</h4><div class="sy1"><p class="gp">• Normaliser les profils de sécurité : un profil par type de compte (DBA, applicatif, consultation)</p><p class="gp">• Centraliser l'audit avec Oracle Audit Vault ou SIEM (Splunk, QRadar)</p><p class="gp">• Séparer les environnements : aucun compte DBA sur PRODUCTION sauf intervention planifiée</p><p class="gp">• Fréquence de revue : hebdomadaire (score) + trimestrielle (audit complet des privilèges)</p></div></div><div><h4 class="gh4">Cloud / Oracle Autonomous (ATP/ADW)</h4><div class="sy1"><p class="gp">• Le chiffrement TDE est activé par défaut — vérifier la rotation des clés</p><p class="gp">• Oracle Data Safe fournit un audit de sécurité intégré (compatible oradbmon)</p><p class="gp">• Les comptes ADMIN sont limités — privilégier Oracle Cloud Identity</p></div></div>`,
    emergency: `<div class="gcard red"><h5 class="gh5 c-red">Compte compromis — Verrouillage immédiat</h5><p class="gp">Suspicion d'accès non autorisé : verrouiller le compte, tuer les sessions actives, analyser l'audit trail.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Étape 1 : Verrouiller le compte immédiatement
ALTER USER suspicious_user ACCOUNT LOCK;

-- Étape 2 : Tuer toutes les sessions actives
BEGIN
  FOR s IN (SELECT sid, serial# FROM v$session
            WHERE username = &#x27;SUSPICIOUS_USER&#x27;) LOOP
    EXECUTE IMMEDIATE &#x27;ALTER SYSTEM KILL SESSION &#x27;&#x27;&#x27;
      || s.sid || &#x27;,&#x27; || s.serial# || &#x27;&#x27;&#x27; IMMEDIATE&#x27;;
  END LOOP;
END;
/

-- Étape 3 : Analyser les dernières actions (Unified Audit)
SELECT event_timestamp, action_name, object_name, sql_text
FROM unified_audit_trail
WHERE dbusername = &#x27;SUSPICIOUS_USER&#x27;
  AND event_timestamp &gt; SYSTIMESTAMP - INTERVAL &#x27;24&#x27; HOUR
ORDER BY event_timestamp DESC;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange">Attaque brute force — Connexions échouées massives</h5><p class="gp">Le KPI oradbmon affiche un pic de tentatives échouées — identifier la source et bloquer.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les comptes ciblés (Unified Audit)
SELECT dbusername, COUNT(*) AS failed_count,
       MIN(event_timestamp) AS first_attempt,
       MAX(event_timestamp) AS last_attempt
FROM unified_audit_trail
WHERE action_name = &#x27;LOGON&#x27; AND return_code != 0
  AND event_timestamp &gt; SYSTIMESTAMP - INTERVAL &#x27;1&#x27; HOUR
GROUP BY dbusername
ORDER BY failed_count DESC;

-- Vérifier que FAILED_LOGIN_ATTEMPTS est actif
SELECT profile, limit FROM dba_profiles
WHERE resource_name = &#x27;FAILED_LOGIN_ATTEMPTS&#x27;;</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow">Escalade de privilèges — Grant suspect détecté</h5><p class="gp">Un nouveau GRANT DBA ou GRANT ANY PRIVILEGE apparaît dans l'audit — vérifier la légitimité.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Derniers changements de privilèges (24h)
SELECT event_timestamp, dbusername, action_name,
       object_name, sql_text
FROM unified_audit_trail
WHERE action_name IN (&#x27;GRANT&#x27;,&#x27;REVOKE&#x27;)
  AND event_timestamp &gt; SYSTIMESTAMP - INTERVAL &#x27;24&#x27; HOUR
ORDER BY event_timestamp DESC;

-- Révoquer si non autorisé
-- REVOKE DBA FROM unauthorized_user;</pre></div></div></div><div class="gcard purple"><h5 class="gh5 c-purple">Audit désactivé — Perte de traçabilité</h5><p class="gp">Le KPI oradbmon indique « Désactivé » — réactiver pour retrouver la visibilité.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier le statut actuel
SELECT name, value FROM v$parameter
WHERE name = &#x27;audit_trail&#x27;;

-- Réactiver l&#x27;audit traditionnel (nécessite un redémarrage)
ALTER SYSTEM SET audit_trail = DB,EXTENDED SCOPE = SPFILE;

-- Activer la politique Unified Audit (sans redémarrage)
AUDIT POLICY ORA_LOGON_FAILURES;
AUDIT POLICY ORA_SECURECONFIG;</pre></div></div></div><p class="gp note">oradbmon fonctionne en lecture seule — aucune de ces commandes n'est exécutée automatiquement.</p>`,
    decision_tree: `<div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                    ┌──────────────────────────┐
                    │  Score sécurité oradbmon │
                    │      est en baisse ?       │
                    └──────────┬───────────────┘
                               │
                    ┌──────────▼───────────────┐
                    │  Laquelle des 4 composantes│
                    │  est rouge (breakdown) ?  │
                    └──────────┬───────────────┘
              ┌───────────┬───┴─────┬───────────┐
              ▼           ▼         ▼           ▼
         ┌─────────┐┌─────────┐┌─────────┐┌──────────┐
         │Hygiène  ││Audit    ││Politique││Pouvoir   │
         │comptes  ││(25 pts) ││MDP      ││élevé     │
         │(30 pts) ││         ││(25 pts) ││(20 pts)  │
         └────┬────┘└────┬────┘└────┬────┘└────┬─────┘
              │          │          │          │
              ▼          ▼          ▼          ▼
         Expirer MDP  Étendre la  Activer    Auditer puis
         par défaut,  traçabilité VERIFY     révoquer rôles
         verrouiller  (politique  FUNCTION   critiques et
         les comptes  unified ou  (voir      grants PUBLIC
         inutilisés   DB,EXTENDED sec.5)     (voir sec.5)
                      voir urg.4)</pre></div></div></div><div><div><h5 class="gh5">Chemin Critique</h5><p class="gp">Audit absent + Connexions échouées élevées = intervention immédiate obligatoire (section 8)</p></div><div><h5 class="gh5">Chemin Correctif</h5><p class="gp">MDP faible + Comptes inactifs = durcissement des profils + verrouillage (section 5)</p></div><div><h5 class="gh5">Chemin Préventif</h5><p class="gp">Revue trimestrielle des privilèges + révision des grants PUBLIC (section 5 + checklist)</p></div></div>`,
    sql_verification: `<p class="gp">Ces requêtes reproduisent la logique des métriques affichées par oradbmon (mêmes vues, mêmes exclusions). Les chiffres peuvent différer légèrement : plafonds de collecte, cache court côté serveur, collecte d'audit en arrière-plan. Utilisez-les comme point de départ de vérification.</p><div class="sql-block"><h5 class="sql-h5">KPI Comptes : total, actifs, inactifs</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Reproduit les KPI de la Vue d&#x27;ensemble (SYS/SYSTEM exclus, comme l&#x27;écran)
SELECT
  COUNT(*) AS total_users,
  SUM(CASE WHEN account_status = &#x27;OPEN&#x27; THEN 1 ELSE 0 END) AS open_users,
  SUM(CASE WHEN account_status LIKE &#x27;%LOCKED%&#x27;
            OR account_status LIKE &#x27;%EXPIRED%&#x27; THEN 1 ELSE 0 END) AS inactive_users
FROM dba_users
WHERE username NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;);</pre></div></div><div class="sql-block"><h5 class="sql-h5">KPI Tentatives échouées</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Combine audit traditionnel et Unified Audit (comme oradbmon)
-- Adapter la fenêtre à celle affichée (jusqu&#x27;à 7 jours selon la collecte)
SELECT &#x27;unified&#x27; AS source, COUNT(*) AS cnt
FROM unified_audit_trail
WHERE action_name = &#x27;LOGON&#x27; AND return_code != 0
  AND event_timestamp &gt; SYSTIMESTAMP - INTERVAL &#x27;24&#x27; HOUR
UNION ALL
SELECT &#x27;traditional&#x27;, COUNT(*)
FROM dba_audit_trail
WHERE action_name = &#x27;LOGON&#x27; AND returncode != 0
  AND timestamp &gt; SYSDATE - 1;</pre></div></div><div class="sql-block"><h5 class="sql-h5">KPI Comptes à pouvoir élevé</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Comptes CONNECTABLES avec privilèges critiques OU rôles critiques
-- Mêmes 19 privilèges et mêmes exclusions que le calcul réel
SELECT COUNT(DISTINCT username) AS privileged_users FROM (
  SELECT p.grantee AS username
  FROM dba_sys_privs p
  JOIN dba_users u ON p.grantee = u.username
  WHERE p.privilege IN (
    &#x27;CREATE ANY TABLE&#x27;,&#x27;DROP ANY TABLE&#x27;,&#x27;ALTER ANY TABLE&#x27;,
    &#x27;DELETE ANY TABLE&#x27;,&#x27;CREATE USER&#x27;,&#x27;DROP USER&#x27;,
    &#x27;ALTER USER&#x27;,&#x27;GRANT ANY PRIVILEGE&#x27;,&#x27;GRANT ANY ROLE&#x27;,
    &#x27;CREATE ANY PROCEDURE&#x27;,&#x27;EXECUTE ANY PROCEDURE&#x27;,
    &#x27;SELECT ANY TABLE&#x27;,&#x27;UPDATE ANY TABLE&#x27;,&#x27;INSERT ANY TABLE&#x27;,
    &#x27;ALTER SYSTEM&#x27;,&#x27;ALTER DATABASE&#x27;,
    &#x27;CREATE PUBLIC SYNONYM&#x27;,&#x27;DROP PUBLIC SYNONYM&#x27;,&#x27;CREATE ANY DIRECTORY&#x27;)
  AND p.grantee NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;DBA&#x27;,
    &#x27;ANONYMOUS&#x27;,&#x27;APPQOSSYS&#x27;,&#x27;DBSNMP&#x27;,&#x27;DIP&#x27;,&#x27;ORACLE_OCM&#x27;,&#x27;OUTLN&#x27;,&#x27;XDB&#x27;)
  AND (u.account_status = &#x27;OPEN&#x27; OR u.account_status LIKE &#x27;EXPIRED(GRACE)%&#x27;)
  UNION
  SELECT r.grantee AS username
  FROM dba_role_privs r
  JOIN dba_users u ON r.grantee = u.username
  WHERE r.granted_role IN (&#x27;DBA&#x27;,&#x27;IMP_FULL_DATABASE&#x27;,
    &#x27;EXP_FULL_DATABASE&#x27;,&#x27;DATAPUMP_IMP_FULL_DATABASE&#x27;)
  AND r.grantee NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;DBA&#x27;,
    &#x27;ANONYMOUS&#x27;,&#x27;APPQOSSYS&#x27;,&#x27;DBSNMP&#x27;,&#x27;DIP&#x27;,&#x27;ORACLE_OCM&#x27;,&#x27;OUTLN&#x27;,&#x27;XDB&#x27;)
  AND (u.account_status = &#x27;OPEN&#x27; OR u.account_status LIKE &#x27;EXPIRED(GRACE)%&#x27;)
);</pre></div></div><div class="sql-block"><h5 class="sql-h5">KPI Grants PUBLIC dangereux</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- La métrique compte les INSERT/UPDATE/DELETE sur tables accordés à PUBLIC
-- (hors schémas SYS/SYSTEM) — PAS les EXECUTE sur packages
SELECT COUNT(*) AS public_grants_count
FROM dba_tab_privs
WHERE grantee = &#x27;PUBLIC&#x27;
  AND privilege IN (&#x27;DELETE&#x27;,&#x27;UPDATE&#x27;,&#x27;INSERT&#x27;)
  AND owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;);</pre></div></div>`,
    checklist: `<div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Consulter le score de sécurité oradbmon — vérifier qu'il est stable</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Vérifier le KPI connexions échouées (24h) — pic anormal ?</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Vérifier qu'aucun nouveau compte OPEN n'est apparu sans autorisation</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Contrôler l'onglet Constats — nouvelle vulnérabilité détectée ?</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-green">Vérifications Hebdomadaires (15 min)</h4><div class="gcheck-rows"><div class="gcheck-row green"><span class="gcheck-num">1</span><p class="gp">Réviser les comptes à pouvoir élevé — les privilèges sont-ils encore justifiés ?</p></div><div class="gcheck-row green"><span class="gcheck-num">2</span><p class="gp">Comparer le score avec celui de la revue précédente (le noter à chaque revue) — dégradation progressive ?</p></div><div class="gcheck-row green"><span class="gcheck-num">3</span><p class="gp">Auditer les connexions depuis des postes inhabituels (si audit actif)</p></div><div class="gcheck-row green"><span class="gcheck-num">4</span><p class="gp">Vérifier que l'audit trail ne sature pas le tablespace SYSAUX</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Revue Trimestrielle (1h)</h4><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Revue complète des privilèges : chaque compte a-t-il le strict minimum ?</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Revue des profils : PASSWORD_VERIFY_FUNCTION activée sur tous les profils ?</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Revue des grants PUBLIC : révoquer les EXECUTE inutiles</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Vérifier les comptes système : SCOTT, HR, DBSNMP sont-ils verrouillés ?</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Générer un rapport PDF oradbmon pour archivage conformité</p></div></div></div><h4 class="gh4 c-amber">Conseils oradbmon</h4><div class="gcheck-tips"><div class="sy2"><div><p class="gp">Utilisez l'export PDF comme preuve d'audit pour les régulateurs</p></div><div><p class="gp">Un score maintenu à 80+ au fil de vos revues = base bien sécurisée</p></div><div><p class="gp">Le score ne mesure pas le chiffrement (TDE) ni le réseau (SSL) — complétez avec un audit infrastructure</p></div></div></div></div>`,
    faq: `<div class="sy3"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Que mesure exactement le score de sécurité oradbmon ?</p><p class="gp">Le score analyse 4 composantes sur 100 points : hygiène des comptes (30 pts), configuration d'audit (25 pts), politique de mots de passe (25 pts) et comptes à pouvoir élevé (20 pts). Les grants PUBLIC dangereux retirent jusqu'à 5 pts à la composante privilèges ; les tentatives de connexion échouées sont affichées à titre informatif et n'entrent pas dans le score. Chaque composante est basée sur des requêtes réelles contre les vues DBA.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Pourquoi la colonne "Dernière connexion" est vide sur certaines bases ?</p><p class="gp">La colonne LAST_LOGIN de DBA_USERS n'existe que depuis Oracle 12c. Sur Oracle 11g, oradbmon affiche « Non suivi » dans la colonne et ne pénalise pas les comptes dormants (la mesure n'est pas disponible — aucune donnée n'est inventée).</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Quelle différence entre audit traditionnel et Unified Audit ?</p><p class="gp">L'audit traditionnel (AUDIT_TRAIL=DB) écrit dans SYS.AUD$ (vue DBA_AUDIT_TRAIL). L'Unified Audit (Oracle 12c+) centralise tout dans UNIFIED_AUDIT_TRAIL et utilise des politiques (AUDIT POLICY). Les deux peuvent coexister (mode mixte). Sur Oracle 19c, AUDIT SESSION seul ne fonctionne pas en Unified — il faut utiliser AUDIT POLICY ORA_LOGON_FAILURES.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Que signifie "Comptes à pouvoir élevé" dans oradbmon ?</p><p class="gp">Ce sont les comptes OPEN qui possèdent soit des privilèges système critiques (ALTER SYSTEM, DROP ANY TABLE, GRANT ANY PRIVILEGE...) soit des rôles critiques (DBA, IMP_FULL_DATABASE, EXP_FULL_DATABASE). Le score pénalise proportionnellement au nombre de ces comptes. Un seul compte DBA est normal ; cinq est un signal d'alerte.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Pourquoi les comptes système verrouillés ne sont-ils pas pénalisés ?</p><p class="gp">Un compte système Oracle (SYS, SYSTEM, DBSNMP, etc.) verrouillé est dans son état de sécurité optimal : il ne peut plus ouvrir de session, l'évaluation de risque l'exclut donc. Le score pénalise deux faits mesurés : les mots de passe par défaut (DBA_USERS_WITH_DEFPWD) et la proportion de comptes OPEN jamais connectés. Les comptes d'infrastructure Oracle sont affichés « Non évalué » (le modèle de risque ne les note pas).</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment améliorer rapidement un score inférieur à 60 ?</p><p class="gp">Actions à fort impact : 1) Activer PASSWORD_VERIFY_FUNCTION sur le profil DEFAULT (+10 pts — la pénalité réellement appliquée). 2) Verrouiller les comptes jamais connectés pour repasser sous 30% des comptes OPEN (jusqu'à +10 pts). 3) Mettre en place une couverture complète des connexions via une politique Unified Audit (à chaud, sans redémarrage) : la composante Audit passe à 25 pts, moins 5 si audit_sys_operations reste désactivé. Chaque recommandation de l'onglet Constats affiche son gain exact.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">oradbmon peut-il modifier la base de données ?</p><p class="gp">Non. oradbmon fonctionne exclusivement en lecture seule (SELECT sur les vues DBA). Aucun ALTER, GRANT, REVOKE ou DROP n'est exécuté. Les scripts SQL affichés dans l'onglet Constats et l'onglet Aide sont des recommandations à exécuter manuellement par un DBA autorisé.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Que sont les "grants PUBLIC à risque" ?</p><p class="gp">PUBLIC est un pseudo-utilisateur Oracle — tout privilège accordé à PUBLIC est automatiquement hérité par TOUS les comptes. Les EXECUTE sur UTL_FILE (accès fichiers serveur), UTL_HTTP (requêtes HTTP sortantes), DBMS_SQL (SQL dynamique) accordés à PUBLIC permettent à n'importe quel compte d'effectuer des opérations dangereuses.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Quel est le périmètre exact de l'analyse oradbmon ?</p><p class="gp">oradbmon analyse : privilèges directs (DBA_SYS_PRIVS), rôles de premier niveau (DBA_ROLE_PRIVS), profils de mot de passe (DBA_PROFILES), audit trail (DBA_AUDIT_TRAIL + UNIFIED_AUDIT_TRAIL), grants PUBLIC (DBA_TAB_PRIVS), et les accès SYSDBA/SYSOPER via V$PWFILE_USERS quand la vue est accessible (badge dans l'onglet Utilisateurs). Non couvert : rôles récursifs (rôle dans un rôle), chiffrement TDE, sécurité réseau (SSL/TLS).</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Pourquoi le score oradbmon diffère-t-il d'Oracle Data Safe ?</p><p class="gp">Oracle Data Safe utilise les benchmarks CIS (Center for Internet Security) avec 150+ contrôles. oradbmon se concentre sur les 4 composantes les plus actionnables pour un DBA ou administrateur sans expertise sécurité avancée. Les deux approches sont complémentaires — Data Safe pour la conformité détaillée, oradbmon pour le monitoring opérationnel quotidien.</p></div></div></div>`,
  },
  licences: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">Édition Oracle</p><p class="gterm-d">Niveau de base du SGBD Oracle : Express (XE — gratuit, limité), Standard Edition 2 (SE2 — 2 sockets max), Enterprise Edition (EE — illimité, payant). Visible via V$VERSION et PRODUCT_COMPONENT_VERSION. Détermine quelles options sont disponibles ou nécessitent une licence séparée.</p></div><div class="gterm-card"><p class="gterm-t">Option Oracle</p><p class="gterm-d">Module complémentaire payant : Partitioning, Advanced Compression, Advanced Security, RAC, Active Data Guard, In-Memory… Listé dans V$OPTION avec VALUE = TRUE/FALSE. TRUE indique le binaire installé, pas l'usage métier ni la couverture contractuelle.</p></div><div class="gterm-card"><p class="gterm-t">Management Pack</p><p class="gterm-d">Pack de gestion payant Enterprise : Diagnostics Pack (AWR, ASH), Tuning Pack (SQL Advisors), Database Lifecycle Management Pack. Contrôlé par le paramètre control_management_pack_access (NONE/DIAGNOSTIC/DIAGNOSTIC+TUNING).</p></div><div class="gterm-card"><p class="gterm-t">V$OPTION</p><p class="gterm-d">Vue système listant les options Oracle compilées dans le binaire. Colonne VALUE : TRUE = installé, FALSE = absent. Reflète l'installation, pas la licence ni l'usage. Une option TRUE peut être désactivée par chopt sur Linux/Unix.</p></div><div class="gterm-card"><p class="gterm-t">DBA_FEATURE_USAGE_STATISTICS</p><p class="gterm-d">Vue Oracle alimentée chaque semaine par le job MMON. CURRENTLY_USED = TRUE indique que la fonctionnalité a été détectée comme utilisée. C'est la vue de référence consultée par les auditeurs LMS Oracle lors d'un contrôle de conformité.</p></div><div class="gterm-card"><p class="gterm-t">control_management_pack_access</p><p class="gterm-d">Paramètre Oracle régulant l'accès aux Management Packs. Valeurs : NONE (aucun pack accessible), DIAGNOSTIC (Diagnostics Pack autorisé), DIAGNOSTIC+TUNING (Diagnostics + Tuning autorisés). Modifiable via ALTER SYSTEM avec privilège ALTER SYSTEM.</p></div><div class="gterm-card"><p class="gterm-t">LMS (License Management Services)</p><p class="gterm-d">Équipe Oracle dédiée aux audits de conformité licence. Utilise des scripts officiels (Oracle Server Worksheet, Options &amp; Packs Usage Statistics) consultant principalement DBA_FEATURE_USAGE_STATISTICS et V$OPTION. Un audit LMS peut être déclenché contractuellement.</p></div><div class="gterm-card"><p class="gterm-t">CSI (Customer Support Identifier)</p><p class="gterm-d">Identifiant de support Oracle attaché à chaque contrat. Permet d'accéder à My Oracle Support (MOS), de télécharger les patches et d'ouvrir des SR. Le CSI lie l'instance Oracle aux licences déclarées dans le contrat.</p></div><div class="gterm-card"><p class="gterm-t">Core Factor / Cœur</p><p class="gterm-d">Coefficient publié par Oracle pour calculer les licences Processor selon le processeur physique : Licence Processor = (cœurs physiques × core factor). La valeur applicable à votre processeur est donnée par la Core Factor Table publiée par Oracle, seule référence à jour. V$OSSTAT expose NUM_CPU_CORES et NUM_CPU_SOCKETS.</p></div><div class="gterm-card"><p class="gterm-t">NUP (Named User Plus)</p><p class="gterm-d">Métrique de licence par utilisateur nommé (humain ou device). Minimum Oracle = 25 NUP par processeur licencié pour Enterprise Edition. V$LICENSE expose SESSIONS_HIGHWATER (pic d'usage). Alternative à la licence Processor pour les contextes faible nombre d'utilisateurs.</p></div><div class="gterm-card"><p class="gterm-t">Audit Oracle (LMS Audit)</p><p class="gterm-d">Procédure formelle de contrôle de conformité : Oracle envoie un script (Review Lite ou full LMS), le client l'exécute en SYSDBA, retourne les résultats. Fenêtre de réponse : selon votre contrat, souvent de l'ordre de 30 à 45 jours. Risque : sur-licence facturée + intérêts de retard.</p></div><div class="gterm-card"><p class="gterm-t">ULA (Unlimited License Agreement)</p><p class="gterm-d">Contrat Oracle d'usage illimité de produits définis pour une durée fixe (3-5 ans). En fin de ULA, le client déclare son usage qui devient le plafond licencié à perpétuité. Phase de certification critique : la photo de l'usage à la sortie scelle le périmètre futur.</p></div></div>`,
    what: `<p class="gp">Une licence Oracle définit ce que vous avez le droit d'utiliser : l'édition (SE2, EE), les options activées (Partitioning, Advanced Security…), les management packs (Diagnostics, Tuning), et la métrique de licence (Processor, NUP). Ce domaine détecte techniquement ce qui est installé ou utilisé sur votre instance — il ne connaît pas votre contrat et ne juge pas la conformité.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Édition Oracle : la fondation</h5><p class="gp">L'édition (Express XE, Standard SE2, Enterprise EE) détermine ce que vous payez ET ce que vous pouvez activer. Express est gratuite mais limitée, avec des plafonds qui dépendent de la version (11 Go de données et 1 Go de RAM en XE 11.2 ; 12 Go et 2 Go à partir de XE 18c). SE2 est plafonnée à 2 sockets maximum. EE est illimitée mais nettement plus chère, et beaucoup d'options ne sont disponibles qu'en EE.</p></div><div class="ginfo green"><h5 class="gh5">Options : modules à licencier séparément</h5><p class="gp">Les options (Partitioning, Advanced Compression, Advanced Security, RAC, Active Data Guard, In-Memory…) sont vendues séparément en plus de l'édition. V$OPTION = TRUE indique le binaire installé, pas la licence souscrite. Une option installée ET utilisée mais non licenciée = risque de sur-facturation lors d'un audit.</p></div><div class="ginfo amber"><h5 class="gh5">Management Packs : payants en EE</h5><p class="gp">Diagnostics Pack (AWR, ASH, ADDM) et Tuning Pack (SQL Tuning Advisor, SQL Access Advisor) sont payants même en Enterprise Edition. Contrôlés par le paramètre control_management_pack_access. Valeur NONE = aucun pack utilisé. Ces deux packs ne sont proposés qu'en Enterprise Edition : en Standard Edition 2, ils ne sont pas disponibles. Seul votre contrat fait foi.</p></div></div>`,
    why: `<div class="ginfo red"><h5 class="gh5">Impact financier : audits LMS</h5><p class="gp">Une option utilisée mais non licenciée découverte lors d'un audit LMS Oracle peut représenter des sommes considérables : Oracle peut demander une régularisation rétroactive, dont le montant et les modalités dépendent de votre contrat. Les options les plus coûteuses sont Partitioning, Advanced Compression, Active Data Guard et Diagnostics+Tuning Pack.</p><ul class="glist"><li>• Audit LMS = délai de réponse selon votre contrat, souvent de l'ordre de 30 à 45 jours</li><li>• Sur-licence facturée au prix catalogue (pas de remise rétroactive)</li><li>• La régularisation se traite avec Oracle : ses modalités dépendent de votre contrat et de la discussion commerciale</li></ul></div><div class="ginfo orange"><h5 class="gh5">Activation involontaire d'options</h5><p class="gp">Beaucoup d'options Oracle s'activent automatiquement dès qu'une fonctionnalité est utilisée — même par accident. Un CREATE TABLE ... PARTITION BY active Partitioning. Un SELECT depuis SQL Developer Tuning Advisor active Tuning Pack. Une seule requête peut suffire à enregistrer l'usage dans DBA_FEATURE_USAGE_STATISTICS pour l'année.</p></div><div class="ginfo yellow"><h5 class="gh5">Erreurs de dimensionnement</h5><p class="gp">Sous-licencier (moins que l'usage réel) expose à un audit. Sur-licencier (plus que nécessaire) gaspille du budget. Une SE2 limitée à 2 sockets ignorée sur un serveur 4 sockets viole le contrat. Le suivi continu des options et des sockets actifs est indispensable pour anticiper les renégociations contractuelles.</p></div>`,
    architecture: `<p class="gp">Oracle expose les informations de licence via plusieurs vues système, chacune avec son niveau de preuve technique :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌────────────────────────────────────────────────┐
│         Sources Oracle pour les Licences        │
├────────────────────────────────────────────────┤
│  V$VERSION              → Édition / Version     │
│  V$OPTION               → Options installées    │
│  V$PARAMETER            → Configuration packs   │
│  DBA_REGISTRY           → Composants Oracle     │
│  DBA_FEATURE_USAGE_STATISTICS → Usage observé   │
│  V$LICENSE              → Sessions / NUP        │
│  V$OSSTAT               → CPU / cœurs / sockets │
└────────────────────────────────────────────────┘

Niveaux de preuve technique (du plus faible au plus fort) :

  Installé  ──────► V$OPTION = TRUE      (binaire présent)
       │
  Configuré ─────► V$PARAMETER non-NULL  (paramètre actif)
       │
  Présent ──────► DBA_REGISTRY VALID     (composant chargé)
       │
  Usage observé ► DBA_FEATURE_USAGE_STATISTICS
                  CURRENTLY_USED = TRUE  ◄── Référence LMS</pre></div></div></div><div><h5 class="gh5 c-indigo">Vues système consultées par oradbmon</h5><ul class="glist"><li><strong>V$VERSION</strong> — Bannière Oracle complète : édition, version, patchset</li><li><strong>V$OPTION</strong> — Options compilées dans le binaire (TRUE/FALSE)</li><li><strong>V$PARAMETER</strong> — Paramètres dont control_management_pack_access</li><li><strong>DBA_REGISTRY</strong> — Composants Oracle installés avec STATUS</li><li><strong>DBA_FEATURE_USAGE_STATISTICS</strong> — Détection d'usage par le job MMON (référence LMS)</li><li><strong>V$LICENSE</strong> — Sessions concurrentes et plafond NUP configuré</li><li><strong>V$OSSTAT</strong> — Infrastructure : nombre de CPU, cœurs, sockets</li></ul><p class="gp note">oradbmon n'interroge AUCUNE vue AWR / ASH / DBA_HIST — aucune licence Diagnostics Pack n'est requise.</p></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Tenir un inventaire à jour des licences</strong><p class="gp">Documentez votre contrat Oracle (CSI, édition, options, métrique) dans un référentiel partagé. Mettez à jour à chaque renouvellement. Sans inventaire fiable, impossible de comparer l'usage observé à la couverture contractuelle lors d'un audit.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Désactiver les options non licenciées</strong><p class="gp">Sur Linux/Unix, l'utilitaire chopt permet de désactiver les options non utilisées (ex : chopt disable partitioning). Empêche toute activation involontaire. Nécessite un arrêt de l'instance et une recompilation du binaire — à planifier en fenêtre de maintenance.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Configurer control_management_pack_access=NONE</strong><p class="gp">Si vous n'avez pas Diagnostics ni Tuning Pack, fixez ce paramètre à NONE. Bloque techniquement l'utilisation involontaire des packs payants. Documente votre intention de ne pas les utiliser — utile en cas d'audit.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Surveiller DBA_FEATURE_USAGE_STATISTICS chaque semaine</strong><p class="gp">C'est la vue de référence consultée par les auditeurs LMS. Une revue hebdomadaire détecte tôt les activations involontaires. Le job MMON met cette vue à jour environ une fois par semaine — surveillance précoce = correction possible avant détection LMS.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Limiter l'accès SYSDBA et ALTER SYSTEM</strong><p class="gp">Réservez ces privilèges aux DBA seniors et tracez les ALTER SYSTEM. Active toutes les options et packs en quelques commandes. Un développeur curieux qui crée une table avec « CREATE TABLE ... PARTITION BY RANGE ... » peut déclencher un usage Partitioning enregistré pour l'année.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Vérifier les sockets en SE2 (max 2)</strong><p class="gp">L'édition Standard Edition 2 est limitée contractuellement à 2 sockets physiques maximum. Un déploiement sur un serveur 4 sockets viole le contrat — même si seuls 2 sockets sont actifs. V$OSSTAT expose NUM_CPU_SOCKETS pour validation.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Anticiper les audits LMS (auto-évaluation)</strong><p class="gp">Réalisez votre propre audit interne tous les 6 mois en utilisant les scripts officiels Oracle (Server Worksheet, Options &amp; Packs Usage Statistics). Identifiez les écarts AVANT qu'Oracle les facture. Donne le temps de désactiver, négocier ou licencier proactivement.</p></div></li></ul>`,
    commands: `<div class="sql-block"><h5 class="sql-h5">Identifier l'édition Oracle exacte</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Édition + version + patchset
SELECT banner FROM v$version;

-- Détail composants installés
SELECT product, version, status FROM product_component_version;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Lister les options installées (V$OPTION)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Options Oracle compilées dans le binaire
SELECT parameter, value
FROM v$option
ORDER BY parameter;

-- Filtrer uniquement les options activées
SELECT parameter FROM v$option WHERE value = &#x27;TRUE&#x27; ORDER BY parameter;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier l'usage observé (référence LMS)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Fonctionnalités actuellement utilisées (référence LMS)
SELECT name, currently_used, detected_usages,
       last_usage_date, version
FROM dba_feature_usage_statistics
WHERE currently_used = &#x27;TRUE&#x27;
ORDER BY name;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Vérifier le paramètre des Management Packs</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Configuration des packs Diagnostics/Tuning
SELECT name, value, description
FROM v$parameter
WHERE name = &#x27;control_management_pack_access&#x27;;

-- Valeurs : NONE | DIAGNOSTIC | DIAGNOSTIC+TUNING</pre></div></div><div class="sql-block"><h5 class="sql-h5">Sessions concurrentes et NUP (V$LICENSE)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Plafond NUP configuré et pic d&#x27;usage
SELECT sessions_max, sessions_warning,
       sessions_current, sessions_highwater,
       users_max
FROM v$license;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Infrastructure CPU (V$OSSTAT)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- CPU, cœurs et sockets pour calcul Processor licences
SELECT stat_name, value
FROM v$osstat
WHERE stat_name IN (&#x27;NUM_CPUS&#x27;,&#x27;NUM_CPU_CORES&#x27;,&#x27;NUM_CPU_SOCKETS&#x27;,&#x27;PHYSICAL_MEMORY_BYTES&#x27;);</pre></div></div>`,
    strategies: `<div class="gcard teal"><h4 class="gh4">PME / Petites Bases (SE2 typique)</h4><p class="gp note">Faible budget, infrastructure limitée à 2 sockets</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• Privilégier Standard Edition 2 — sensiblement moins chère que EE</li><li>• Vérifier le serveur cible : maximum 2 sockets physiques</li><li>• control_management_pack_access = NONE — les Management Packs ne sont pas proposés en Standard Edition 2</li><li>• Désactiver les options non utilisées via chopt si possible</li><li>• Audit interne tous les 6 mois avec oradbmon</li></ul><div class="sql-block"><h5 class="sql-h5">-- Vérification SE2 conformité</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Édition observée + sockets
SELECT banner FROM v$version WHERE banner LIKE &#x27;%Edition%&#x27;;

SELECT stat_name, value
FROM v$osstat
WHERE stat_name = &#x27;NUM_CPU_SOCKETS&#x27;;
-- Si SE2 et &gt; 2 sockets : non-conformité contractuelle</pre></div></div></div><div class="gcard blue"><h4 class="gh4">Enterprise / Grandes Bases (EE + options)</h4><p class="gp note">Charge élevée, options critiques (Partitioning, RAC, Active Data Guard)</p><p class="gp strong c-blue">Configuration recommandée :</p><ul class="glist"><li>• Tableau Excel des licences avec CSI, options, métriques, dates de support</li><li>• Surveillance hebdomadaire de DBA_FEATURE_USAGE_STATISTICS</li><li>• Procédure d'escalade : DBA → SOX → Direction Achats</li><li>• Auto-audit semestriel avec scripts Oracle officiels</li><li>• Anticiper les renégociations 12 mois avant échéance</li><li>• Considérer un ULA si l'usage augmente sur 3+ ans</li></ul><div class="sql-block"><h5 class="sql-h5">-- Audit complet options + usage</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Toutes les options activées avec usage récent
SELECT o.parameter AS option_name,
       NVL(f.currently_used, &#x27;N/A&#x27;) AS used,
       f.last_usage_date
FROM v$option o
LEFT JOIN dba_feature_usage_statistics f
  ON UPPER(f.name) LIKE &#x27;%&#x27; || UPPER(o.parameter) || &#x27;%&#x27;
WHERE o.value = &#x27;TRUE&#x27;
ORDER BY o.parameter;</pre></div></div></div><div class="gcard purple"><h4 class="gh4">Cloud / Hybride (BYOL ou License Included)</h4><p class="gp note">OCI, AWS RDS Oracle, Azure Database</p><p class="gp strong c-purple">Configuration recommandée :</p><ul class="glist"><li>• BYOL : Bring Your Own License — réutilise vos licences on-premise</li><li>• License Included : tarif horaire incluant la licence</li><li>• Vérifier les Authorized Cloud Environments (Oracle Cloud Policy)</li><li>• Le nombre de licences requis en cloud dépend de la politique Oracle applicable aux environnements cloud autorisés et de votre contrat</li></ul></div>`,
    emergency: `<div class="gcard red"><h5 class="gh5 c-red"> Audit LMS Oracle déclenché</h5><p class="gp">Oracle vous demande d'exécuter le script Review Lite ou full LMS. Délai de réponse selon votre contrat, souvent de l'ordre de 30 à 45 jours. Réalisez d'abord un dry-run interne pour anticiper les écarts avant de retourner les résultats.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Dry-run audit : options activées + usage observé
SELECT o.parameter AS option_oracle,
       o.value AS installed,
       f.currently_used AS used_now,
       f.detected_usages AS total_detections,
       f.last_usage_date
FROM v$option o
LEFT JOIN dba_feature_usage_statistics f
  ON UPPER(f.name) LIKE &#x27;%&#x27; || UPPER(o.parameter) || &#x27;%&#x27;
WHERE o.value = &#x27;TRUE&#x27;
  AND (f.currently_used = &#x27;TRUE&#x27; OR f.detected_usages &gt; 0)
ORDER BY f.last_usage_date DESC NULLS LAST;</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> Option payante détectée mais non licenciée</h5><p class="gp">oradbmon a détecté un usage observé d'une option non couverte par votre contrat. Action immédiate : identifier la session/objet utilisateur, désactiver l'usage, puis évaluer si une licence rétroactive est nécessaire.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Identifier les objets utilisant Partitioning
SELECT owner, table_name, partitioning_type, partition_count
FROM dba_part_tables
WHERE owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;SYSAUX&#x27;)
ORDER BY owner, table_name;

-- Index partitionnés
SELECT owner, index_name, partitioning_type
FROM dba_part_indexes
WHERE owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;SYSAUX&#x27;);</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> Activation accidentelle d'un Management Pack</h5><p class="gp">Un ALTER SYSTEM SET control_management_pack_access a élargi l'accès. Revenir à NONE immédiatement et tracer la session ayant exécuté le changement (V$PARAMETER + audit trail).</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Revenir à un état sécurisé
ALTER SYSTEM SET control_management_pack_access = &#x27;NONE&#x27;
  SCOPE = BOTH;

-- Vérification
SELECT name, value FROM v$parameter
WHERE name = &#x27;control_management_pack_access&#x27;;</pre></div></div></div><div class="gcard purple"><h5 class="gh5 c-purple"> Violation socket SE2 (&gt; 2 sockets)</h5><p class="gp">Une instance SE2 hébergée sur un serveur &gt; 2 sockets viole le contrat. Solutions : migrer vers un serveur de 2 sockets maximum, ou passer en Enterprise Edition. Faites vérifier votre situation au regard de votre contrat Oracle avant toute décision.</p><div class="sql-block"><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Vérifier la configuration sockets
SELECT stat_name, value
FROM v$osstat
WHERE stat_name IN (&#x27;NUM_CPUS&#x27;,&#x27;NUM_CPU_CORES&#x27;,&#x27;NUM_CPU_SOCKETS&#x27;);

-- Édition installée
SELECT banner FROM v$version WHERE rownum = 1;</pre></div></div></div><div class="mt3">oradbmon conserve l'historique des constats licence pour faciliter la préparation d'un dry-run audit ou la traçabilité d'une activation involontaire.</div>`,
    decision_tree: `<p class="gp">Suivez cet arbre pour réagir face à un constat du domaine Licences :</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>oradbmon signale un point d&#x27;attention licence ?
│
├── Option payante avec usage observé ?
│   ├── OUI → Couverte par le contrat ?
│   │   ├── OUI → Documenter l&#x27;usage, maintenir licence
│   │   └── NON → Identifier l&#x27;objet/session, désactiver,
│   │             puis évaluer licence rétroactive
│   └── NON → Pack de management activé ?
│       ├── OUI → control_management_pack_access ?
│       │   ├── NONE → Faux positif, ignorer
│       │   └── DIAGNOSTIC/+TUNING → Vérifier souscription
│       └── NON → Édition / sockets cohérents ?
│           ├── SE2 + &gt; 2 sockets → Plan de remédiation urgent
│           └── EE + sockets OK → Système conforme</pre></div></div></div><div><div><h5 class="gh5 c-red">Chemin Option non licenciée</h5><p class="gp">Identifier objet → désactiver → contacter Oracle Sales</p></div><div><h5 class="gh5 c-orange">Chemin Pack activé</h5><p class="gp">Forcer control_management_pack_access = NONE</p></div><div><h5 class="gh5 c-yellow">Chemin Sockets SE2</h5><p class="gp">Migrer serveur ou upgrader vers EE</p></div></div>`,
    sql_verification: `<div data-slot="alert" role="alert"><div data-slot="alert-description">Ces requêtes vérifient indépendamment les données présentées par oradbmon. Exécutez-les dans SQL*Plus ou SQL Developer avec un compte disposant de SELECT_CATALOG_ROLE.</div></div><div class="sql-block"><h5 class="sql-h5">Compter les options activées</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(*) AS options_enabled
FROM v$option
WHERE value = &#x27;TRUE&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Compter les fonctionnalités utilisées (référence LMS)</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT COUNT(*) AS features_currently_used
FROM dba_feature_usage_statistics
WHERE currently_used = &#x27;TRUE&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Édition Oracle complète</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT banner_full FROM v$version WHERE rownum = 1;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Configuration Management Pack</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, value
FROM v$parameter
WHERE name = &#x27;control_management_pack_access&#x27;;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Composants installés</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT comp_id, comp_name, status, version
FROM dba_registry
ORDER BY comp_id;</pre></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à maintenir une posture licence saine. Suivez-la régulièrement pour anticiper un audit LMS et éviter les sur-facturations.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Consulter l'Indice de Vigilance Licence dans oradbmon</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Vérifier qu'aucun nouveau constat « usage observé » n'apparaît</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Contrôler que control_management_pack_access n'a pas été modifié</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">S'assurer qu'aucun ALTER SYSTEM lié aux licences n'a été exécuté</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Documenter toute action DBA pouvant activer une option (PARTITION, COMPRESS…)</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Réinterroger DBA_FEATURE_USAGE_STATISTICS (le job MMON est hebdomadaire)</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Comparer les options activées avec votre inventaire contractuel</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Vérifier les éventuels changements de paramètres système</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Contrôler le pic de sessions concurrentes (V$LICENSE.sessions_highwater)</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Réviser les comptes utilisateurs créés (impact métrique NUP)</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Exporter le rapport licence oradbmon pour archivage</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Réaliser un dry-run audit avec les scripts officiels Oracle (Server Worksheet)</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Vérifier la cohérence édition / sockets / cœurs (V$OSSTAT)</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Comparer l'inventaire d'options avec le contrat Oracle (CSI)</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Auditer les composants DBA_REGISTRY récemment activés (status VALID)</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Mettre à jour le tableau de suivi des licences (échéances support)</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Anticiper les renégociations contractuelles à 12 mois</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Communiquer un point licence à la Direction Achats / DSI</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>DBA_FEATURE_USAGE_STATISTICS est mis à jour environ une fois par semaine — un usage récent peut ne pas y apparaître immédiatement</li><li>Une option « TRUE » dans V$OPTION ne signifie pas usage facturable — l'usage observé compte (DBA_FEATURE_USAGE_STATISTICS)</li><li>control_management_pack_access = NONE est la meilleure protection contre les activations involontaires</li><li>Conservez l'historique exporté des rapports oradbmon — preuves utiles en cas de contestation d'audit</li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p>oradbmon consulte uniquement les vues Oracle non-licenciées (V$OPTION, V$PARAMETER, DBA_FEATURE_USAGE_STATISTICS) et n'active aucune option. La supervision elle-même n'introduit aucun risque licence.</p></div></div></div></div>`,
    faq: `<div class="sy3"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">oradbmon peut-il activer une option payante par erreur ?</p><p class="gp">Non. oradbmon exécute uniquement des SELECT en lecture seule sur des vues système non-licenciées (V$OPTION, V$PARAMETER, DBA_FEATURE_USAGE_STATISTICS). Aucune commande ALTER SYSTEM, aucun appel à AWR/ASH/Tuning Advisor n'est jamais effectué. La supervision est neutre vis-à-vis des licences.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">V$OPTION = TRUE signifie-t-il que je dois licencier l'option ?</p><p class="gp">Non. V$OPTION reflète uniquement le binaire installé. La licence dépend de l'usage observé (DBA_FEATURE_USAGE_STATISTICS) ET de votre contrat. Une option TRUE non utilisée n'est pas facturable. Oracle facture l'usage, pas l'installation.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Comment désactiver complètement une option installée ?</p><p class="gp">Sur Linux/Unix, utilisez l'utilitaire chopt fourni avec Oracle Database : « chopt disable partitioning » par exemple. Nécessite un arrêt de l'instance et une recompilation du binaire. Sur Windows, désinstallation/réinstallation depuis setup.exe. Procédure à valider en pré-production avant la prod.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">control_management_pack_access = NONE bloque-t-il vraiment AWR ?</p><p class="gp">Oui. Avec NONE, l'accès aux Advisors et aux rapports AWR est bloqué. C'est la meilleure protection contre une activation involontaire de Diagnostics Pack. Pour ce que couvre exactement votre licence, seul votre contrat fait foi.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre Standard Edition (SE) et Standard Edition 2 (SE2) ?</p><p class="gp">SE2 a été introduite avec Oracle 12.1.0.2 (2015) : SE et SE1 ont alors cessé d'être commercialisées. SE2 impose des limites contractuelles : maximum 2 sockets par instance, maximum 16 threads CPU. SE1 (encore présente sur du 11g) avait une limite de 2 sockets également. EE n'a pas ces limites, mais son tarif est nettement supérieur — reportez-vous au tarif Oracle en vigueur.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Combien de temps avant un audit LMS dois-je préparer un dry-run ?</p><p class="gp">Au moins 30 jours avant la fenêtre de réponse prévue par votre contrat. Cela permet d'identifier les écarts, désactiver les usages involontaires, et le cas échéant ouvrir une discussion commerciale avec Oracle Sales avant que LMS ne formalise la non-conformité. Idéalement, faites un dry-run tous les 6 mois en routine.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">L'Indice de Vigilance oradbmon est-il un score de conformité ?</p><p class="gp">Non. L'Indice de Vigilance est un indicateur technique qui mesure les éléments à vérifier (options activées, packs, fonctionnalités utilisées, sockets). Il ne juge ni votre contrat ni votre conformité — seul votre service Achats / Direction Juridique avec Oracle Sales peut évaluer la conformité contractuelle.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Cet écran nécessite-t-il une licence Diagnostics Pack pour fonctionner ?</p><p class="gp">Non. Les vues consultées (V$VERSION, V$OPTION, V$PARAMETER, DBA_REGISTRY, DBA_FEATURE_USAGE_STATISTICS, V$LICENSE, V$OSSTAT) sont toutes accessibles en SE2 et EE sans pack additionnel. Aucune vue AWR / ASH / DBA_HIST n'est interrogée.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Puis-je utiliser oradbmon sur une base Oracle Express (XE) ?</p><p class="gp">Oui. Oracle Express XE est gratuite et permet l'accès en lecture aux vues V$ et DBA_*. Le domaine Licences détectera l'édition XE et la signalera comme édition observée. Notez qu'XE impose des plafonds de volumétrie et de RAM qui dépendent de la version : 11 Go de données et 1 Go de RAM en XE 11.2, 12 Go et 2 Go à partir de XE 18c — ces limites sont contractuelles et techniques.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment réagir face à un constat « usage observé » d'une option non couverte ?</p><p class="gp">1) Identifier précisément l'objet ou la session déclencheuse (DBA_PART_TABLES pour Partitioning, etc.). 2) Désactiver l'usage immédiatement (DROP PARTITION, etc.). 3) Le drapeau CURRENTLY_USED peut retomber à FALSE, mais l'historique reste lisible (FIRST_USAGE_DATE / LAST_USAGE_DATE) : la trace ne s'efface pas. 4) Évaluer si une licence rétroactive est nécessaire en concertation avec Oracle Sales et votre Direction Achats.</p></div></div></div>`,
  },
  recommendations: {
    glossary: `<div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">ORCHESTRATEUR</p><p class="gterm-d">Mécanisme interne de oradbmon qui consulte simultanément les 13 vues de supervision (Capacité, Sécurité, Sauvegardes, etc.), regroupe leurs constats et compose le plan d'action. Le domaine Recommandations n'effectue lui-même aucune mesure : il se contente d'agréger ce que les autres vues ont déjà détecté.</p></div><div class="gterm-card"><p class="gterm-t">ACTION IMMÉDIATE</p><p class="gterm-d">Constat à examiner et corriger sans délai. Badge rouge dans le plan d'action. Risque opérationnel élevé ou conformité critique. Exemples : tablespace SYSTEM &gt; 95% d'occupation, archivelog désactivé en production, échec de sauvegarde sur les 24 dernières heures.</p></div><div class="gterm-card"><p class="gterm-t">ACTION PRIORITAIRE</p><p class="gterm-d">Constat à organiser dans une fenêtre de maintenance. Badge orange. Risque modéré, traitement structuré. Exemples : index INVALID, statistiques obsolètes sur tables critiques, paramètre Oracle non aligné sur les recommandations.</p></div><div class="gterm-card"><p class="gterm-t">SURVEILLANCE</p><p class="gterm-d">Constat à observer dans le temps, pas d'urgence. Badge jaune. Tendance à suivre. Exemples : croissance régulière d'un tablespace, sessions inactives sur la durée, attentes Oracle stables en arrière-plan.</p></div><div class="gterm-card"><p class="gterm-t">OPTIMISATION</p><p class="gterm-d">Constat sans urgence opérationnelle, à considérer pour fiabiliser ou consolider l'environnement. Badge bleu. Inclut notamment les éléments de licence (options, packs, features) qui nécessitent une validation contractuelle externe — seul le contrat Oracle fait foi, oradbmon ne tranche jamais à votre place.</p></div><div class="gterm-card"><p class="gterm-t">QUICK WIN</p><p class="gterm-d">Étiquette posée par oradbmon sur les constats correspondant à une action standard, à faible effort, à mesure confirmée et reconnue comme sans risque — par exemple le verrouillage d'un compte Oracle utilisant un mot de passe par défaut connu. Quand un constat n'est pas labellisé Quick Win, c'est qu'oradbmon n'a pas voulu engager votre confiance sur une action qui pourrait dépendre de votre contexte.</p></div><div class="gterm-card"><p class="gterm-t">CONFIANCE</p><p class="gterm-d">Qualité de la donnée d'origine, affichée sur chaque constat : Confirmé (mesure directe, ex: tablespace à 95%) &gt; Déduit (corrélation, ex: pas de sauvegarde complète depuis 7 jours) &gt; Partiel (privilèges insuffisants pour mesurer entièrement) &gt; Non vérifiable (vue source indisponible).</p></div><div class="gterm-card"><p class="gterm-t">EFFORT</p><p class="gterm-d">Estimation qualitative du coût d'application : Faible (une commande SQL simple, moins de 5 minutes) / Moyen (planification, 15 à 60 minutes) / Élevé (interruption de service, scripts complexes) / Selon contexte (dépend de votre infrastructure).</p></div><div class="gterm-card"><p class="gterm-t">DÉDUPLICATION</p><p class="gterm-d">Mécanisme qui regroupe les constats identiques détectés par plusieurs vues en un seul item. Exemple : un tablespace SYSTEM à 95% peut être remonté à la fois par le domaine Capacité et par le domaine Sauvegardes. Le plan d'action affiche un seul constat avec les deux sources cliquables — pour éviter le bruit sans masquer le contexte.</p></div><div class="gterm-card"><p class="gterm-t">COUVERTURE</p><p class="gterm-d">Indicateur affiché en haut du dashboard qui mesure combien de vues sur 13 ont effectivement été analysées (ex: 13/13 = complète, 12/13 = partielle). Une couverture partielle signale qu'une vue a échoué (privilèges manquants, vue indisponible) — le plan d'action peut donc être incomplet.</p></div><div class="gterm-card"><p class="gterm-t">DRILL-DOWN (NAVIGATION SOURCE)</p><p class="gterm-d">Possibilité de cliquer sur la source d'un constat pour ouvrir la vue d'origine et y consulter le contexte complet (graphes, historique, métriques détaillées). Indispensable avant d'agir : un même chiffre peut signifier un pic ponctuel ou une tendance de fond.</p></div><div class="gterm-card"><p class="gterm-t">SOURCE</p><p class="gterm-d">Domaine oradbmon d'où provient un constat (l'un des 13 domaines mesurés : Capacité, Sécurité, Sauvegardes, etc.). Un constat peut avoir plusieurs sources si le problème est transverse. Le bouton Source est cliquable et ouvre directement la vue d'origine.</p></div></div>`,
    what: `<div class="sy4"><p class="gp">Le domaine Recommandations est l'orchestrateur transverse de oradbmon. Contrairement aux 13 autres vues (Capacité, Sécurité, etc.) qui mesurent une dimension précise, ce domaine n'effectue aucune mesure : il agrège les constats détectés par les autres vues et les présente comme un plan d'action priorisé.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Plan d'action transverse multi-vues</h5><p class="gp">13 vues mesurées sont interrogées en parallèle. Chacune retourne ses constats (findings) au format normalisé. L'orchestrateur les fusionne en une seule liste triée par tier d'urgence, ce qui évite au DBA de naviguer entre toutes les vues pour bâtir son plan.</p></div><div class="ginfo green"><h5 class="gh5">Déduplication intelligente</h5><p class="gp">Un même problème détecté par plusieurs vues (ex: tablespace SYSTEM à 95% remonté à la fois par Capacité et par Sauvegardes) apparaît comme un seul constat dans le plan d'action, avec plusieurs sources cliquables. Vous voyez le problème une fois, mais vous gardez le contexte complet pour décider — pas de bruit, pas de perte d'information.</p></div><div class="ginfo amber"><h5 class="gh5">Typologie en 4 niveaux visibles</h5><p class="gp">Les constats sont classés sur 4 niveaux de criticité : Action immédiate (rouge — à corriger sans délai), Action prioritaire (orange — à planifier), Surveillance (jaune — à observer), Optimisation (bleu — à considérer). Aucun score agrégé n'est calculé — un pourcentage global serait trompeur sur une vue qui agrège des problèmes hétérogènes.</p></div></div></div>`,
    why: `<div class="sy4"><p class="gp">Sans vue transverse, un DBA doit consulter manuellement 13 vues pour bâtir son plan d'action et risque de manquer des problèmes critiques noyés dans le bruit. Trois risques justifient une vue d'orchestration dédiée.</p><div class="sy3"><div class="ginfo red"><h5 class="gh5">Risque sans vue transverse</h5><p class="gp">Un problème critique (ex: archivelog désactivé) peut être noyé parmi des dizaines de constats de surveillance et passer inaperçu. La vue transverse force la remontée Immédiate en tête.</p><ul class="glist"><li>Multiplication des allers-retours entre vues</li><li>Risque de manquer un constat critique</li><li>Pas de priorisation globale possible</li></ul></div><div class="ginfo orange"><h5 class="gh5">Risque de couverture incomplète</h5><p class="gp">Si une ou plusieurs vues n'ont pas pu être analysées (privilèges insuffisants, délai dépassé, vue indisponible), le plan d'action devient incomplet. L'indicateur de couverture en haut du dashboard (ex: 12/13) signale ce cas et précise la cause. Un nombre faible de constats n'est donc PAS forcément un bon signe — il peut simplement indiquer que la vue manque d'informations.</p></div><div class="ginfo yellow"><h5 class="gh5">Risque d'interprétation</h5><p class="gp">Ce domaine ne possède aucun score de santé global — un pourcentage agrégé serait trompeur car il pourrait masquer l'absence de mesure (un score de 100% peut signifier aucun problème détecté… ou aucune vue analysée). Les compteurs par niveau (Action immédiate / Action prioritaire / Surveillance / Optimisation) sont les seuls indicateurs fiables, à toujours croiser avec l'indicateur de couverture.</p></div></div></div>`,
    architecture: `<div class="sy4"><p class="gp">L'orchestrateur suit un pipeline en 4 étapes : interrogation parallèle des 13 vues, normalisation des constats au format commun, déduplication par signature stable, tri multi-critères.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌────────────────────────────────────────────────────────┐
│        COMMENT LA VUE RECOMMANDATIONS EST CONSTRUITE   │
└────────────────────────────────────────────────────────┘

  ÉTAPE 1 — CONSULTATION DES 13 VUES (en parallèle)
  ────────────────────────────────────────────────────────
  ┌─ Capacité ──┬─ Sécurité ──┬─ Sauvegardes ─┬─ Perf ──┐
  │  Objets     │  Verrous    │  Attentes     │  Jobs   │
  │  Fichiers   │  Processus  │  Alertes      │  Licen. │
  │  Journalis. │             │               │         │
  └─────────────┴─────────────┴───────────────┴─────────┘
                            │
                            ▼
  ÉTAPE 2 — MISE EN FORME COMMUNE
  ────────────────────────────────────────────────────────
  Chaque constat est ramené à un format unifié :
    • Niveau de criticité (Immédiate / Prioritaire / etc.)
    • Niveau de confiance (Confirmé / Déduit / etc.)
    • Effort estimé (Faible / Moyen / Élevé)
    • Titre + description bilingues (FR / EN)
    • Vue(s) d&#x27;origine et preuves chiffrées
                            │
                            ▼
  ÉTAPE 3 — DÉDUPLICATION
  ────────────────────────────────────────────────────────
  Les constats identiques détectés par plusieurs vues sont
  fusionnés en un seul item. Les vues d&#x27;origine restent
  toutes affichées comme sources cliquables.
                            │
                            ▼
  ÉTAPE 4 — TRI DU PLAN D&#x27;ACTION
  ────────────────────────────────────────────────────────
  Ordre d&#x27;affichage des constats :
    1. Niveau de criticité (Immédiate en tête)
    2. Niveau de confiance (Confirmé en premier)
    3. Effort estimé (Faible en premier)
    4. Domaine concerné (ordre stable)
    5. Titre (ordre alphabétique)
                            │
                            ▼
  RÉSULTAT — Plan d&#x27;action priorisé + état de couverture</pre></div></div></div><p class="gp note">À chaque rafraîchissement de l'écran Recommandations, les 13 vues sont reconsultées : le plan d'action est toujours à jour, et le temps d'affichage dépend de la vue la plus lente du périmètre.</p></div>`,
    best_practices: `<ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Traiter les Actions immédiates en premier</strong><p class="gp">Le plan d'action place les constats Immédiats en tête de liste. Toujours les épuiser avant de passer aux Prioritaires. Un constat Immédiat ignoré peut dégénérer en incident dans les heures qui suivent (exemple : tablespace SYSTEM saturé → erreur ORA-01653 → arrêt applicatif).</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Valider rapidement les Quick Wins</strong><p class="gp">Les Quick Wins combinent un effort faible et une mesure confirmée. À traiter dans la semaine : ils stabilisent l'environnement, réduisent le bruit dans la supervision, et améliorent la précision des diagnostics suivants. Empiriquement, 60% du gain de stabilité provient de 20% de l'effort.</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Navigation systématique vers la vue source</strong><p class="gp">Ne jamais agir sur un constat sans son contexte. Cliquer sur la source ouvre la vue d'origine avec ses graphes et son historique. Indispensable pour distinguer un pic ponctuel d'une tendance de fond, ou pour valider les conditions d'application d'une commande SQL.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Licences = échange contractuel obligatoire</strong><p class="gp">Les constats relatifs aux licences Oracle (options, packs, features) apparaissent en niveau Optimisation et ne sont JAMAIS des verdicts contractuels. Seul le contrat Oracle fait foi. Toujours valider avec votre référent contractuel avant de prendre une décision sur l'usage d'une option payante.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Couverture incomplète = corriger les privilèges en priorité</strong><p class="gp">Si la couverture indique une valeur inférieure à 13/13, le plan d'action est incomplet. Identifier la vue manquante (privilèges insuffisants ou vue indisponible), corriger côté Oracle, puis rafraîchir. Une vue 12/13 peut masquer des constats critiques sur la 13e vue manquante.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Vérifier de nouveau après chaque action corrective</strong><p class="gp">Après application d'une action, rafraîchir l'écran Recommandations. Le constat doit disparaître ou changer de niveau de criticité — sinon la correction est partielle ou inefficace. Cette boucle de vérification est la garantie d'une amélioration mesurable et continue de l'environnement.</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Exporter PDF/CSV pour partage avec votre direction</strong><p class="gp">Les boutons d'export PDF et CSV (en haut de la vue) génèrent un rapport synthétique transverse, indispensable pour les comités de pilotage mensuels. Le PDF inclut un résumé exécutif (nombre de constats par niveau, principaux Quick Wins) adapté à un public non technique.</p></div></li></ul>`,
    investigate: `<div class="sy4"><p class="gp">Avant d'agir sur un constat, vous devez en comprendre le contexte précis. La meilleure démarche reste la navigation vers la vue source (clic sur le badge Source du constat). Si vous souhaitez aller plus loin, voici quelques requêtes Oracle utiles pour examiner manuellement les objets concernés. Ces scripts sont en lecture seule, conçus pour le diagnostic.</p><div class="sql-block"><h5 class="sql-h5">Diagnostic : sessions actives à un instant T</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Sessions actives, leur état et leur utilisateur
SELECT sid, serial#, username, status, machine,
       program, sql_id, event, blocking_session
  FROM v$session
 WHERE status = &#x27;ACTIVE&#x27;
   AND username IS NOT NULL
 ORDER BY username, sid;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Diagnostic : occupation des tablespaces</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Pourcentage utilisé par tablespace permanent
SELECT t.tablespace_name,
       ROUND(SUM(t.bytes)/1024/1024, 2)  AS taille_mb,
       ROUND(SUM(t.bytes - NVL(f.bytes,0))/SUM(t.bytes) * 100, 2) AS pct_used
  FROM dba_data_files t
  LEFT JOIN (
    SELECT file_id, SUM(bytes) AS bytes
      FROM dba_free_space
     GROUP BY file_id
  ) f ON f.file_id = t.file_id
 GROUP BY t.tablespace_name
 ORDER BY pct_used DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Diagnostic : objets invalides récents</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Objets invalides triés par date de modification
SELECT owner, object_type, object_name,
       last_ddl_time, status
  FROM dba_objects
 WHERE status = &#x27;INVALID&#x27;
   AND owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;DBSNMP&#x27;,&#x27;OUTLN&#x27;,&#x27;APPQOSSYS&#x27;)
 ORDER BY last_ddl_time DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Diagnostic : sauvegardes RMAN récentes</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Sauvegardes RMAN des 7 derniers jours
SELECT input_type, status,
       start_time, end_time,
       ROUND(elapsed_seconds/60, 1) AS duree_min,
       ROUND(output_bytes/1024/1024/1024, 2) AS taille_gb
  FROM v$rman_backup_job_details
 WHERE start_time &gt; SYSDATE - 7
 ORDER BY start_time DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Diagnostic : statistiques obsolètes</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- Tables aux statistiques marquées obsolètes
SELECT owner, table_name, num_rows,
       last_analyzed, stale_stats
  FROM dba_tab_statistics
 WHERE stale_stats = &#x27;YES&#x27;
   AND owner NOT IN (&#x27;SYS&#x27;,&#x27;SYSTEM&#x27;,&#x27;DBSNMP&#x27;)
 ORDER BY last_analyzed NULLS FIRST;</pre></div></div><div class="mt3"><p class="gp"><strong>Bonne pratique :</strong> Toujours exécuter ces requêtes sur l'environnement où le constat a été détecté, et confronter les résultats à la valeur affichée par oradbmon. Si les chiffres divergent, c'est souvent qu'un délai s'est écoulé entre les deux mesures.</p></div></div>`,
    strategies: `<div class="sy4"><p class="gp">Le domaine Recommandations n'est utile que s'il s'inscrit dans un cycle d'exploitation régulier. Trois stratégies complémentaires permettent d'en tirer le maximum sans surcharger les équipes.</p><div class="gcard teal"><h4 class="gh4">Stratégie 1 — Cycle hebdomadaire</h4><p class="gp note">Recommandé pour les équipes en exploitation continue</p><ul class="glist"><li>• Lundi matin (15 min) : revue des constats Immédiats apparus le week-end</li><li>• Mardi (30 min) : traitement des Quick Wins (effort faible, gain élevé)</li><li>• Mercredi (1 h) : planification des Prioritaires nécessitant une fenêtre de maintenance</li><li>• Vendredi (15 min) : vérification que les actions de la semaine ont bien résolu les constats</li></ul></div><div class="gcard teal"><h4 class="gh4">Stratégie 2 — Quick Wins en premier (effort × confiance)</h4><p class="gp note">Maximiser le retour sur investissement temps</p><p class="gp">oradbmon pose lui-même l'étiquette Quick Win sur les constats qui réunissent trois conditions : effort faible, mesure confirmée, et action standard reconnue comme sans risque. Si oradbmon a identifié des Quick Wins sur votre périmètre, ils apparaissent dans le Plan d'action sous forme de badge Quick Win, et la Vue d'ensemble affiche un bandeau « X Quick Win(s) disponible(s) ».</p><p class="gp note">Note : un constat à effort faible et confiance confirmée n'est pas systématiquement marqué Quick Win — l'étiquette est volontairement réservée aux actions sûres et largement éprouvées, pour ne pas engager votre confiance sur une opération qui pourrait dépendre de votre contexte spécifique.</p><p class="gp">Pour les constats non labellisés Quick Win, croisez deux critères avant chaque traitement :</p><ul class="glist"><li>• Effort Faible + Confiance Confirmée = candidat à traiter rapidement, après vérification du contexte côté vue source</li><li>• Effort Faible + Confiance Déduite = vérifier la mesure côté vue source d'abord</li><li>• Effort Moyen + Confiance Confirmée = planifier la semaine en cours</li><li>• Effort Élevé = nécessite une étude de risque et une fenêtre de maintenance dédiée</li></ul></div><div class="gcard teal"><h4 class="gh4">Stratégie 3 — Partage mensuel avec votre direction</h4><p class="gp note">Valoriser le travail de supervision auprès des décideurs</p><ul class="glist"><li>• Début de mois : export PDF du plan d'action et de l'évolution des compteurs</li><li>• Mi-mois : présentation des Quick Wins traités et du nombre de constats résolus</li><li>• Fin de mois : identification des tendances (croissance, dégradation) à partir des constats récurrents</li><li>• Sur demande : export CSV pour transmission à un DBA externe, à un prestataire ou pour intégration dans un outil de gestion d'incidents</li></ul></div></div>`,
    incident: `<div class="sy4"><p class="gp">En situation de crise (production dégradée, application indisponible, alerte client), l'écran Recommandations sert de cockpit central. Voici la démarche recommandée pour passer le plus rapidement possible du symptôme à l'action.</p><div class="gcard red"><h5 class="gh5">1. Filtrer sur Action immédiate</h5><p class="gp">Dans le plan d'action, isolez uniquement les constats Immédiats. Ce sont eux qui sont susceptibles d'expliquer un incident en cours. Les Prioritaires et Surveillance ne provoquent généralement pas d'arrêt applicatif à eux seuls.</p></div><div class="gcard orange"><h5 class="gh5">2. Lire chaque constat avec attention</h5><p class="gp">Pour chaque Immédiat, lisez le titre, la description et les sources affichées. Un constat Immédiat précise toujours la nature du problème (saturation, blocage, indisponibilité) et le domaine concerné. Ces éléments orientent immédiatement vers la cause probable.</p></div><div class="gcard yellow"><h5 class="gh5">3. Naviguer vers la vue source</h5><p class="gp">Cliquez sur le badge Source du constat le plus pertinent. La vue d'origine vous montrera le graphe d'évolution, l'historique, et les métriques associées. C'est là que vous validez si le problème est en cours d'aggravation, stable ou en reprise.</p></div><div class="gcard purple"><h5 class="gh5">4. Exécuter l'action recommandée</h5><p class="gp">Appliquez l'action décrite par oradbmon, en mode contrôlé (sauvegarde de l'état avant, fenêtre annoncée à l'équipe, rollback préparé). Si une commande SQL est suggérée, la lire entièrement avant exécution et l'adapter à votre environnement — oradbmon ne connaît pas vos contraintes locales.</p></div><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>   FILTRER             LIRE               NAVIGUER            EXÉCUTER
  ─────────         ───────────         ──────────         ────────────
  Immédiate    →    Titre + desc    →   Vue source    →   Action ciblée
   uniquement       sources               graphes          + vérification

  (sélection)       (compréhension)     (contexte)        (résolution)</pre></div></div></div><div class="mt3"><p class="gp"><strong>oradbmon en crise :</strong> Le rafraîchissement de l'écran Recommandations est suffisamment rapide pour suivre l'évolution d'un incident. N'hésitez pas à rafraîchir toutes les 1-2 minutes pendant l'incident — si un constat Immédiat disparaît, c'est que votre action a porté.</p></div></div>`,
    decision_tree: `<div class="sy4"><p class="gp">Face à un constat, la bonne réaction dépend de plusieurs paramètres : la criticité, la qualité de la mesure (confiance), l'effort estimé et la fenêtre de maintenance disponible. Cet arbre vous aide à choisir la bonne action en moins d'une minute.</p><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>                    ┌────────────────────────┐
                    │  CONSTAT AFFICHÉ ?     │
                    └──────────┬─────────────┘
                               │
                ┌──────────────┴──────────────┐
                │                             │
              NON                           OUI
                │                             │
                ▼                             ▼
       ┌────────────────┐         ┌────────────────────────┐
       │ Couverture OK? │         │  Niveau de criticité ? │
       └────────┬───────┘         └────────────┬───────────┘
                │                              │
       ┌────────┴─────────┐         ┌──────────┼──────────┐
       │                  │         │          │          │
     NON                OUI      Immédiate Prioritaire  Optim.
       │                  │         │          │          │
       ▼                  ▼         ▼          ▼          ▼
 Corriger          Tout va     Examiner   Planifier    Lecture
 privilèges        bien        sans         maintenance seule
 OU vue            (rien à     délai        + tester en
 indisponible      faire)                   préprod
 et rafraîchir
                                            │
                                            ▼
                                     Confiance ?
                                     ┌──────┴──────┐
                                Confirmée      Déduite/
                                                Partielle
                                     │              │
                                     ▼              ▼
                              Action ciblée   Vérifier la
                              (Quick Win si   mesure côté
                              effort faible)  vue source
                                              d&#x27;abord</pre></div></div></div><div class="mt4"><div><p class="gp strong">Chemin idéal</p><p class="gp">Constat affiché → Couverture 13/13 → Immédiat → Confiance Confirmée → Action ciblée immédiate (Quick Win).</p></div><div><p class="gp strong">Chemin prudent</p><p class="gp">Constat Prioritaire ou Confiance Déduite → vérifier la mesure côté vue source → planifier en fenêtre de maintenance.</p></div><div><p class="gp strong">Chemin bloquant</p><p class="gp">Couverture incomplète (ex: 10/13) → ne pas se fier au nombre de constats affichés. Corriger les privilèges Oracle ou réveiller la vue indisponible avant tout.</p></div></div></div>`,
    coverage: `<div class="sy4"><p class="gp">L'indicateur de couverture affiché en haut de la vue (ex: 13/13, 12/13 partielle) est un repère essentiel. Il indique combien des 13 vues mesurées ont effectivement contribué au plan d'action. Une couverture incomplète change radicalement la lecture du nombre de constats.</p><div><table><thead><tr><th>Affichage</th><th>Signification</th><th>Cause probable</th><th>Action côté DBA</th></tr></thead><tbody><tr><td>13/13</td><td>Couverture complète</td><td>Toutes les vues ont répondu correctement</td><td>Aucune — vous pouvez vous fier au plan d'action</td></tr><tr><td>12/13</td><td>Couverture partielle</td><td>Une vue n'a pas pu être analysée entièrement</td><td>Identifier la vue manquante et vérifier les privilèges Oracle</td></tr><tr><td>≤ 10/13</td><td>Couverture dégradée</td><td>Plusieurs vues échouent (souvent privilèges insuffisants)</td><td>Auditer le compte de connexion oradbmon et accorder les rôles manquants</td></tr><tr><td>0/13</td><td>Couverture nulle</td><td>Connexion Oracle interrompue ou compte verrouillé</td><td>Vérifier la connectivité réseau et l'état du compte</td></tr></tbody></table></div><div><h5 class="gh5">Impact sur la prise de décision</h5><ul class="glist"><li><strong>Un nombre faible de constats N'EST PAS forcément une bonne nouvelle.</strong> Si la couverture est incomplète, c'est peut-être parce que les vues qui auraient remonté des problèmes sont précisément celles qui n'ont pas pu s'exécuter.</li><li><strong>Un nombre élevé de constats N'EST PAS forcément une mauvaise nouvelle.</strong> La majorité peut être au niveau Optimisation ou Surveillance, sans impact opérationnel direct. Ce sont les compteurs Action immédiate et Action prioritaire qui comptent vraiment.</li><li><strong>Toujours regarder la couverture AVANT de regarder les compteurs.</strong> C'est le préalable à toute lecture statistique fiable du plan d'action.</li></ul></div></div>`,
    checklist: `<div class="sy6"><div data-slot="alert" role="alert"><div data-slot="alert-description">Cette checklist vous aide à intégrer le domaine Recommandations dans votre routine d'exploitation. Les durées indiquées sont des ordres de grandeur — adaptez-les à la taille de votre périmètre.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin avant la prise de poste</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Ouvrir l'écran Recommandations et vérifier l'indicateur de couverture en haut (13/13 attendu)</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Lire la bannière de diagnostic et le compteur Action immédiate (rouge)</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Si Action immédiate &gt; 0 : ouvrir le Plan d'action filtré sur ce niveau et examiner chaque constat</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">Pour chaque constat traité, noter la mesure prise (carnet d'exploitation, ticket, fil d'équipe)</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Rafraîchir la vue en fin de revue pour vérifier que les constats traités ont disparu</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi matin pour préparer la semaine, ou vendredi pour clôturer</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Revue complète des constats Action prioritaire et planification de leur traitement dans la semaine</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Identification des Quick Wins disponibles (badge Quick Win) et traitement immédiat</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Lecture des constats Surveillance (jaune) pour détecter une tendance de dégradation</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Vérification de la stabilité de l'indicateur de couverture sur la semaine (privilèges Oracle inchangés)</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Communication à l'équipe des actions correctives planifiées et de la fenêtre de maintenance retenue</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Bilan de la semaine : nombre de constats résolus, nombre de nouveaux constats apparus, tendance globale</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications mensuelles (30 min)</h4><p class="gp note">À faire en début de mois pour le comité de pilotage</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Export PDF du plan d'action transverse via le bouton Export en haut de la vue</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Analyse des tendances : croissance ou réduction du nombre de constats par niveau</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Identification des constats récurrents (jamais résolus définitivement) pour étude de fond</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Audit des constats Optimisation (bleu) liés aux licences Oracle : à valider avec le référent contractuel</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Présentation de la synthèse à la direction (compteurs, Quick Wins traités, actions correctives appliquées)</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Mise à jour de la documentation interne (procédures revues à la lumière des constats récurrents)</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Formation rapide de l'équipe sur tout nouveau type de constat apparu dans le mois</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li><span>Quick Wins d'abord : empiriquement 60% du gain de stabilité provient de 20% de l'effort. Privilégier les actions labellisées Quick Win avant tout autre constat de même niveau.</span></li><li><span>Navigation systématique : ne jamais agir sur un constat sans avoir ouvert la vue source au moins une fois. Un même chiffre peut être un pic ponctuel ou une tendance de fond.</span></li><li><span>Documentation = capitalisation : noter chaque action prise même mineure. C'est la base de connaissance qui rendra les diagnostics futurs plus rapides et plus fiables.</span></li><li><span>Vérification post-action : après chaque correctif, rafraîchir la vue. Si le constat persiste, le correctif est partiel ou inadapté — ne jamais clôturer sans confirmation visible.</span></li></ul></div><div data-slot="alert" role="alert"><div data-slot="alert-description"><p class="gp strong">Avec oradbmon</p><p class="gp">Cette routine d'exploitation (quotidien / hebdomadaire / mensuel) transforme une supervision réactive en pilotage proactif. Les exports PDF et CSV intégrés permettent de communiquer les résultats à votre direction sans ressaisie manuelle.</p></div></div></div></div>`,
    faq: `<div class="sy3"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">Pourquoi ce domaine ne possède-t-il pas de score de santé ?</p><p class="gp">Un score agrégé sur une vue qui consolide des problèmes de natures différentes (saturation tablespace, sauvegarde absente, index INVALID, etc.) serait artificiel et trompeur. Les compteurs par niveau (Action immédiate / Action prioritaire / Surveillance / Optimisation) sont plus fiables car non lissés.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Ce domaine est-il pris en compte dans le Score de Santé Global de oradbmon ?</p><p class="gp">Non. Le domaine Recommandations est purement orchestratif : il agrège ce que les autres vues détectent. C'est le score des vues mesurées sources (Capacité, Sécurité, Sauvegardes, etc.) qui contribue au Score Global.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Pourquoi certains constats sont-ils en niveau Optimisation et non Action immédiate ?</p><p class="gp">Le niveau Optimisation regroupe les constats sans urgence opérationnelle directe — par exemple les éléments de licence (options, packs, features) qui nécessitent une validation contractuelle externe, ou les améliorations de configuration sans impact immédiat sur la production.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Que faire si la couverture affiche un nombre inférieur à 13/13 ?</p><p class="gp">Identifiez la ou les vues manquantes (généralement affichées en grisé dans la Synthèse par domaine). La cause la plus fréquente est un manque de privilèges Oracle sur le compte de connexion oradbmon. Demandez les rôles SELECT_CATALOG_ROLE et SELECT ANY DICTIONARY à votre DBA, puis rafraîchissez la vue.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Comment exporter le plan d'action en PDF pour ma direction ?</p><p class="gp">Les boutons d'export sont en haut à droite du dashboard. Le bouton vert exporte en CSV (utile pour intégration dans un outil tiers ou retraitement Excel), le bouton orange exporte en PDF (rapport synthétique avec compteurs par niveau, top Quick Wins et liste complète des constats — adapté à un public non technique).</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Quelle est la différence entre Action immédiate et Action prioritaire ?</p><p class="gp">Action immédiate (rouge) signale un risque opérationnel à très court terme — sans correction, un incident peut survenir dans les heures qui suivent. Action prioritaire (orange) signale un problème à traiter dans une fenêtre de maintenance planifiée, sans urgence immédiate mais avec une dégradation potentielle à moyen terme.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Comment oradbmon regroupe-t-il les constats détectés par plusieurs vues ?</p><p class="gp">Un même problème détecté par plusieurs vues (par exemple un tablespace SYSTEM à 95% remonté à la fois par Capacité et par Sauvegardes) apparaît comme un seul constat dans le plan d'action, avec plusieurs sources cliquables. Vous voyez le problème une fois mais vous gardez le contexte complet pour décider — pas de bruit, pas de perte d'information.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">Pourquoi un même constat peut-il apparaître dans plusieurs domaines de la Synthèse par domaine ?</p><p class="gp">Le tableau Synthèse par domaine compte un constat dans chaque domaine d'où il provient. C'est volontaire : cela permet à chaque équipe spécialisée (DBA, exploitant, sécurité) de voir sa propre charge. La somme des colonnes peut donc dépasser le total dédupliqué affiché en haut — c'est mentionné dans la note italique sous le tableau.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Pourquoi un constat Quick Win disparaît-il après mon action corrective ?</p><p class="gp">C'est le comportement attendu : si votre correctif élimine la condition détectée par la vue source (par exemple l'autoextend désactivé sur un tablespace), le constat n'est plus remonté au prochain rafraîchissement. C'est la boucle de feedback recommandée — si un constat persiste après action, c'est que le correctif est partiel.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Comment intégrer les constats Recommandations dans un outil de gestion d'incidents (ServiceNow, JIRA, GLPI…) ?</p><p class="gp">L'export CSV (bouton vert en haut de la vue) contient les colonnes structurées (niveau, domaine, titre, description, action recommandée, sources). Vous pouvez l'importer dans la plupart des outils de gestion d'incidents via leurs fonctions d'import standards ou un script d'import dédié — chaque ligne du CSV correspond à un ticket à créer.</p></div></div></div>`,
  },

  objects: {
    glossary: `<div><div class="glossary-grid"><div class="gterm-card"><p class="gterm-t">Schéma (Schema)</p><p class="gterm-d">Conteneur logique regroupant tous les objets d'un utilisateur Oracle (tables, index, vues, procédures. Chaque utilisateur possède un schéma du même nom. SYS/SYSTEM sont réservés à Oracle.</p></div><div class="gterm-card"><p class="gterm-t">Table</p><p class="gterm-d">Structure de stockage des données en lignes et colonnes. Types : HEAP (standard, IOT, TEMPORARY, EXTERNAL. Le partitionnement permet de diviser les grandes tables (>10GB) pour améliorer les performances.)</p></div><div class="gterm-card"><p class="gterm-t">Index</p><p class="gterm-d">Structure d'accélération pour localiser rapidement les lignes (évite le Full Table Scan. Types : B-TREE, BITMAP, FUNCTION-BASED. Un index UNUSABLE doit être reconstruit avec ALTER INDEX REBUILD.</p></div><div class="gterm-card"><p class="gterm-t">Vue (View)</p><p class="gterm-d">Requête SQL stockée agissant comme une "table virtuelle". Vue MATÉRIALISÉE (MVIEW : résultat physiquement stocké, idéale pour le reporting. Une vue devient INVALID si ses tables sources sont modifiées.)</p></div><div class="gterm-card"><p class="gterm-t">Procédure Stockée</p><p class="gterm-d">Code PL/SQL compilé et stocké dans la base, exécuté côté serveur. Accepte des paramètres IN/OUT. Devient INVALID si un objet référencé est modifié. Recompiler avec ALTER PROCEDURE ... COMPILE.</p></div><div class="gterm-card"><p class="gterm-t">Synonyme (Synonym)</p><p class="gterm-d">Alias permettant de référencer un objet sans spécifier le schéma ou le database link. PRIVATE : visible par son créateur. PUBLIC : accessible par tous les utilisateurs.</p></div><div class="gterm-card"><p class="gterm-t">Déclencheur (Trigger)</p><p class="gterm-d">Code PL/SQL exécuté automatiquement lors d'événements DML (INSERT, UPDATE, DELETE ou DDL. Types : BEFORE/AFTER, FOR EACH ROW ou STATEMENT. Éviter les triggers complexes qui dégradent les performances.</p></div><div class="gterm-card"><p class="gterm-t">Package</p><p class="gterm-d">Conteneur regroupant procédures, fonctions et variables PL/SQL. Composé de SPECIFICATION (interface publique et BODY (implémentation). Oracle fournit DBMS_STATS, DBMS_OUTPUT, UTL_FILE, etc.)</p></div><div class="gterm-card"><p class="gterm-t">Statistiques (Statistics)</p><p class="gterm-d">Métadonnées sur les tables et index pour l'optimiseur. Des statistiques obsolètes provoquent des plans d'exécution inefficaces. Collecte avec DBMS_STATS.GATHER_SCHEMA_STATS.</p></div><div class="gterm-card"><p class="gterm-t">Objet Invalide (Invalid Object)</p><p class="gterm-d">Objet avec statut INVALID dans DBA_OBJECTS. Ne peut pas être exécuté et génère une erreur. Recompilation : ALTER ... COMPILE ou UTL_RECOMP.RECOMP_SERIAL pour tout un schéma.</p></div><div class="gterm-card"><p class="gterm-t">Segment (Segment)</p><p class="gterm-d">Structure physique de stockage d'un objet dans un tablespace. Types : TABLE, INDEX, LOB, UNDO, TEMPORARY. La taille ne rétrécit pas après DELETE - utiliser ALTER TABLE SHRINK SPACE.</p></div><div class="gterm-card"><p class="gterm-t">High Water Mark (HWM)</p><p class="gterm-d">Limite haute des blocs utilisés dans une table. Oracle scanne jusqu'au HWM même si les blocs sont vides après DELETE. Solution : ALTER TABLE SHRINK SPACE ou MOVE pour abaisser le HWM.</p></div></div></div>`,
    what: `<div class="sy4"><p class="gp">Les objets Oracle sont les composants fondamentaux qui constituent votre base de données. Chaque objet a un propriétaire (schéma), un type et un statut. oradbmon inventorie tous vos objets à chaque actualisation : tables, index, vues, procédures, etc. Une gestion proactive des objets favorise les performances et la disponibilité applicative.</p><div class="sy3"><div class="ginfo blue"><h5 class="gh5">Objets de Données — Tables, Index, Vues</h5><p class="gp">Les Tables (HEAP, IOT, partitionnées) stockent les données métier. Les Index (B-Tree, Bitmap, Function-based) accélèrent les requêtes — un index UNUSABLE force le Full Table Scan. Les Vues sont des requêtes SQL stockées ; les Vues Matérialisées (MVIEW) stockent physiquement les résultats pour le reporting.</p></div><div class="ginfo green"><h5 class="gh5">Code PL/SQL — Procédures, Fonctions, Packages, Triggers</h5><p class="gp">Code compilé et stocké dans la base, exécuté côté serveur. Les Packages regroupent procédures et fonctions (SPEC + BODY). Les Triggers s'exécutent automatiquement sur les événements DML/DDL. Un objet PL/SQL INVALID bloque les appels applicatifs (ORA-04063).</p></div><div class="ginfo amber"><h5 class="gh5">Infrastructure — Schémas, Synonymes, Séquences</h5><p class="gp">Les Schémas sont des conteneurs logiques (1 utilisateur = 1 schéma). Les Synonymes simplifient l'accès inter-schémas (PUBLIC = tous, PRIVATE = propriétaire). Les Séquences génèrent des identifiants uniques (NEXTVAL). SYS/SYSTEM sont réservés à Oracle.</p></div></div><div><h4 class="gh4">Architecture des Objets Oracle</h4><div class="gpre-wrap"><div class="sql-block"><div class="sql-pre-wrap"><pre>┌─────────────────────────────────────────────────────────────┐
│                    ORACLE DATABASE                           │
├─────────────────────────────────────────────────────────────┤
│  SCHÉMA (USER                                               │
│  ├── TABLES ─────────────────────────────────────────┐       │
│  │     └── Colonnes, Contraintes, Partitions         │       │
│  │                                                   │       │
│  ├── INDEX ──────────────────────────────────────────┤       │
│  │     └── B-Tree, Bitmap, Unique, Function-based    │       │
│  │                                                   │       │
│  ├── VUES ───────────────────────────────────────────┤       │
│  │     └── Simples, Matérialisées, Modifiables       │       │
│  │                                                   │       │
│  ├── CODE PL/SQL ────────────────────────────────────┤       │
│  │     ├── Procédures (IN/OUT)                       │       │
│  │     ├── Fonctions (RETURN)                        │       │
│  │     ├── Packages (Spec + Body)                    │       │
│  │     └── Triggers (BEFORE/AFTER DML)               │       │
│  │                                                   │       │
│  └── SYNONYMES ──────────────────────────────────────┘       │
│        └── Alias vers objets locaux ou distants              │
│                                                              │
│  Statut : VALID ✓ ou INVALID ✗ (DBA_OBJECTS.STATUS)          │
└──────────────────────────────────────────────────────────────┘</pre></div></div></div></div></div>`,
    why: `<div class="sy4"><div class="ginfo red"><h5 class="gh5">Impact sur la disponibilité</h5><p class="gp">Les objets INVALID (PLS-00905, ORA-04063) provoquent l'échec immédiat de tous les appels applicatifs. Les index UNUSABLE forcent des Full Table Scans — les requêtes passent de 0.01s à 30s+ (×1000 de dégradation sur les tables volumineuses).</p><ul class="glist"><li>• Objets INVALID : application bloquée, utilisateurs ne peuvent plus travailler</li><li>• Index UNUSABLE : timeouts, sessions bloquées, locks en cascade</li><li>• Dépendances cassées : 1 modification → 50+ objets INVALID simultanément</li></ul></div><div class="ginfo orange"><h5 class="gh5">Impact sur les performances</h5><p class="gp">Des statistiques obsolètes provoquent des plans d'exécution erronés — l'optimiseur Oracle utilise des données périmées et génère des plans inefficaces. Conséquence : requêtes lentes inexpliquées, CPU élevé, consommation I/O excessive.</p></div><div class="ginfo yellow"><h5 class="gh5">Impact sur les déploiements</h5><p class="gp">Une modification de table peut invalider 50+ objets dépendants simultanément (procédures, vues, triggers). Sans surveillance proactive, les déploiements cassent la production et nécessitent un rollback d'urgence. Coût : 1 heure d'indisponibilité = perte CA + DBA urgence + impact réputation.</p></div></div>`,
    types: `<div class="sy4"><p class="gp">Oracle distingue plusieurs catégories d'objets, chacune avec des caractéristiques et usages spécifiques. Consultez DBA_OBJECTS pour lister tous les objets par type et schéma.</p><div><div><h4 class="gh4">Tables</h4><p class="gp c-green">Structures de stockage principales. HEAP (standard, IOT (données triées), TEMPORARY (session), EXTERNAL (fichiers OS), PARTITIONED (>10GB).)</p><p class="gp note">Partitionnez les tables >10GB ou >50M lignes pour performances et maintenance</p></div><div><h4 class="gh4">Index</h4><p class="gp c-purple">Accélérateurs de requêtes. B-TREE (haute cardinalité, BITMAP (faible cardinalité), FUNCTION-BASED (expressions), UNIQUE (contrainte), INVISIBLE (test).)</p><p class="gp note">Surveillez V$OBJECT_USAGE pour identifier les index inutilisés à supprimer</p></div><div><h4 class="gh4">Vues</h4><p class="gp c-orange">Requêtes SQL stockées. SIMPLE (1 table, modifiable, COMPLEX (jointures), MATERIALIZED (données stockées, rafraîchissement périodique).)</p><p class="gp note">Utilisez les MVIEW pour le reporting afin de réduire la charge sur les tables sources</p></div><div><h4 class="gh4">Code PL/SQL</h4><p class="gp c-indigo">PROCEDURE (actions, FUNCTION (retourne valeur), PACKAGE (regroupement), TRIGGER (événements DML/DDL). Surveillez STATUS=INVALID.)</p><p class="gp note">Regroupez le code dans des packages pour modularité et performance (chargement unique)</p></div><div><h4 class="gh4">Séquences</h4><p class="gp c-cyan">Générateurs de nombres uniques pour clés primaires. Paramètres : START WITH, INCREMENT BY, CACHE (performance, NOCACHE (sans trou).)</p><p class="gp note">Utilisez CACHE 100+ pour les tables à fort volume d'INSERT</p></div><div><h4 class="gh4">Synonymes</h4><p class="gp c-teal">Alias vers objets locaux ou distants. PRIVATE (propriétaire seul, PUBLIC (tous utilisateurs). Simplifie l'accès inter-schémas.</p><p class="gp note">Évitez les synonymes PUBLIC sauf nécessité - difficiles à auditer</p></div><div><h4 class="gh4">Triggers</h4><p class="gp c-red">Code automatique sur événements. BEFORE/AFTER + INSERT/UPDATE/DELETE. FOR EACH ROW (par ligne ou STATEMENT (par instruction).)</p><p class="gp note">Évitez les triggers lourds - ils ralentissent tous les DML sur la table</p></div><div><h4 class="gh4">Contraintes</h4><p class="gp c-amber">Règles d'intégrité. PRIMARY KEY (unicité + NOT NULL, FOREIGN KEY (relation), CHECK (validation), UNIQUE, NOT NULL.</p><p class="gp note">Vérifiez les FK DISABLED après chargements massifs - peuvent cacher des incohérences</p></div></div><div class="mt4"><div class="sql-block"><h5 class="sql-h5">Vue DBA_OBJECTS - Requête de référence</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT object_type, COUNT(*) AS nb_objets,
       SUM(CASE WHEN status = 'INVALID' THEN 1 ELSE 0 END) AS invalides
FROM dba_objects
WHERE owner NOT IN ('SYS','SYSTEM','PUBLIC')
GROUP BY object_type ORDER BY nb_objets DESC;</pre></div></div></div></div>`,
    best_practices: `<div><ul class="gbp-list"><li class="gbp-item"><span class="gbp-num">1</span><div><strong class="gbp-t">Statistiques à jour</strong><p class="gp">Exécutez DBMS_STATS.GATHER_SCHEMA_STATS hebdomadairement. L'optimiseur Oracle dépend entièrement de statistiques fraîches pour générer des plans d'exécution efficaces. Des statistiques obsolètes causent des full table scans inutiles et multiplient les temps de réponse.</p></div></li><li class="gbp-item"><span class="gbp-num">2</span><div><strong class="gbp-t">Surveillance des objets invalides</strong><p class="gp">Vérifiez quotidiennement DBA_OBJECTS WHERE STATUS='INVALID'. Recompilez immédiatement avec UTL_RECOMP.RECOMP_SERIAL ou ALTER...COMPILE. Un objet INVALID bloque tous les appels applicatifs qui le référencent (ORA-04063).</p></div></li><li class="gbp-item"><span class="gbp-num">3</span><div><strong class="gbp-t">Index monitoring</strong><p class="gp">Activez ALTER INDEX...MONITORING USAGE pour identifier les index inutilisés. Supprimez-les pour économiser espace et améliorer les performances DML (INSERT/UPDATE/DELETE). Chaque index inutile ralentit les écritures sans bénéfice pour les lectures.</p></div></li><li class="gbp-item"><span class="gbp-num">4</span><div><strong class="gbp-t">Éviter les dépendances circulaires</strong><p class="gp">Structurez vos packages en couches : utilitaires → métier → API. Les dépendances circulaires compliquent la recompilation et le déploiement. Utilisez DBA_DEPENDENCIES pour cartographier les dépendances avant tout changement structurel.</p></div></li><li class="gbp-item"><span class="gbp-num">5</span><div><strong class="gbp-t">Synonymes documentés</strong><p class="gp">Évitez les synonymes publics sauf nécessité absolue — ils polluent l'espace de noms global. Documentez chaque synonyme avec son objet cible et son usage métier. Préférez les synonymes privés pour isoler les schémas.</p></div></li><li class="gbp-item"><span class="gbp-num">6</span><div><strong class="gbp-t">Partitionnement proactif</strong><p class="gp">Partitionnez les tables >10GB ou >50M lignes AVANT qu'elles ne deviennent problématiques. Le partitionnement a posteriori nécessite une fenêtre de maintenance et une migration complète des données. Types : RANGE (dates), LIST (catégories), HASH (distribution).</p></div></li><li class="gbp-item"><span class="gbp-num">7</span><div><strong class="gbp-t">Validation post-déploiement</strong><p class="gp">Après chaque déploiement DDL, vérifiez systématiquement : objets invalides, index UNUSABLE, contraintes DISABLED. Intégrez ces vérifications dans votre pipeline CI/CD. Commande : SELECT COUNT(*) FROM DBA_OBJECTS WHERE STATUS='INVALID'.</p></div></li></ul></div>`,
    commands: `<div class="sy4"><div class="sql-block"><h5 class="sql-h5">Lister les objets invalides</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT owner, object_type, object_name, status
FROM dba_objects
WHERE status = 'INVALID'
ORDER BY owner, object_type, object_name;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Recompiler tous les objets invalides</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
EXEC UTL_RECOMP.RECOMP_SERIAL('&amp;schema_name');

-- 
ALTER PROCEDURE schema.proc_name COMPILE;
ALTER PACKAGE schema.pkg_name COMPILE PACKAGE;
ALTER VIEW schema.view_name COMPILE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Index inutilisables</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT owner, index_name, table_name, status
FROM dba_indexes
WHERE status = 'UNUSABLE';

-- 
ALTER INDEX schema.index_name REBUILD ONLINE;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Collecter les statistiques</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
EXEC DBMS_STATS.GATHER_SCHEMA_STATS(
  ownname =&gt; '&amp;schema_name',
  estimate_percent =&gt; DBMS_STATS.AUTO_SAMPLE_SIZE,
  method_opt =&gt; 'FOR ALL COLUMNS SIZE AUTO',
  cascade =&gt; TRUE
);

-- 
EXEC DBMS_STATS.GATHER_TABLE_STATS('&amp;schema_name','&amp;table_name');</pre></div></div><div class="sql-block"><h5 class="sql-h5">Analyser les dépendances</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT name, type, referenced_owner, referenced_name, referenced_type
FROM dba_dependencies
WHERE owner = 'SCHEMA_NAME'
  AND referenced_owner NOT IN ('SYS','PUBLIC')
ORDER BY name, referenced_name;</pre></div></div></div>`,
    strategies: `<div class="sy6"><div class="gcard teal"><h4 class="gh4">PME / Petites Bases (< 100 GB)</h4><p class="gp note">10-50 utilisateurs, croissance modérée</p><p class="gp strong c-teal">Configuration recommandée :</p><ul class="glist"><li>• Statistiques hebdomadaires via DBMS_STATS.GATHER_SCHEMA_STATS</li><li>• Index B-Tree standard (suffisant pour OLTP)</li><li>• Pas de partitionnement nécessaire (<10M lignes)</li><li>• Vérification mensuelle des objets invalides</li><li>• Rebuild index annuel si fragmentation >30%</li></ul><p class="gp strong">Exemple de configuration :</p><div class="sql-block"><h5 class="sql-h5">-- Maintenance hebdomadaire PME</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
BEGIN
  DBMS_STATS.GATHER_SCHEMA_STATS(
    ownname =&gt; '&amp;schema_name',
    estimate_percent =&gt; DBMS_STATS.AUTO_SAMPLE_SIZE,
    method_opt =&gt; 'FOR ALL COLUMNS SIZE AUTO',
    cascade =&gt; TRUE  -- 
  );
END;
/

-- 
SELECT object_type, object_name, status
FROM dba_objects
WHERE owner = '&amp;schema_name' AND status = 'INVALID';</pre></div></div></div><div class="gcard cyan"><h4 class="gh4">Entreprise / Grandes Bases (> 500 GB)</h4><p class="gp note">500+ utilisateurs, haute disponibilité critique</p><p class="gp strong c-cyan">Configuration avancée :</p><ul class="glist"><li>• Statistiques incrémentales quotidiennes (tables partitionnées)</li><li>• Index bitmap pour colonnes à faible cardinalité (reporting)</li><li>• Partitionnement RANGE par date + LOCAL indexes</li><li>• Monitoring automatisé oradbmon des invalides</li><li>• Online rebuild pour maintenance sans downtime</li><li>• Compression avancée sur tables historiques</li></ul><p class="gp strong">Exemple de configuration :</p><div class="sql-block"><h5 class="sql-h5">-- Maintenance quotidienne Enterprise</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
BEGIN
  DBMS_STATS.GATHER_TABLE_STATS(
    ownname =&gt; '&amp;schema_name',
    tabname =&gt; '&amp;table_name',
    granularity =&gt; 'PARTITION',
    incremental =&gt; TRUE,
    degree =&gt; 4  -- 
  );
END;
/

-- 
ALTER INDEX &amp;schema_name.&amp;index_name
  REBUILD ONLINE PARALLEL 4;

-- 
ALTER TABLE &amp;schema_name.&amp;table_name
  MOVE PARTITION &amp;partition_name COMPRESS FOR OLTP;</pre></div></div></div></div>`,
    emergency: `<div class="sy4"><div class="gcard red"><h5 class="gh5 c-red"> Invalidation massive d'objets</h5><p class="gp">Des dizaines d'objets invalides après un déploiement DDL. Les appels applicatifs échouent avec ORA-04063. Recompilation urgente nécessaire.</p><div class="sql-block"><h5 class="sql-h5"></h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
SELECT object_type, COUNT(*) FROM dba_objects
WHERE status='INVALID' GROUP BY object_type;

-- 
EXEC UTL_RECOMP.RECOMP_SERIAL('&amp;schema_name');

-- 
SELECT COUNT(*) FROM dba_objects WHERE status='INVALID';</pre></div></div></div><div class="gcard orange"><h5 class="gh5 c-orange"> Dégradation soudaine des performances</h5><p class="gp">Requêtes 10x plus lentes sans changement de code. Cause probable : statistiques obsolètes ou index UNUSABLE après maintenance.</p><div class="sql-block"><h5 class="sql-h5"></h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
SELECT table_name, last_analyzed, stale_stats
FROM dba_tab_statistics
WHERE owner = '&amp;schema_name' AND stale_stats = 'YES';

-- 
EXEC DBMS_STATS.GATHER_SCHEMA_STATS('&amp;schema_name');

-- 
SELECT index_name FROM dba_indexes WHERE status = 'UNUSABLE';</pre></div></div></div><div class="gcard yellow"><h5 class="gh5 c-yellow"> Dépendances cassées après modification de table</h5><p class="gp">Un ALTER TABLE a invalidé des dizaines de procédures, vues et triggers dépendants. L'application est partiellement en erreur.</p><div class="sql-block"><h5 class="sql-h5"></h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>-- 
SELECT name, type, referenced_name
FROM dba_dependencies
WHERE referenced_name = '&amp;table_name'
  AND referenced_owner = '&amp;schema_name';

-- 
EXEC UTL_RECOMP.RECOMP_SERIAL('&amp;schema_name');</pre></div></div></div><div class="mt3">oradbmon détecte automatiquement les objets invalides, les index UNUSABLE et les statistiques obsolètes dans l'onglet Vue d'ensemble.</div></div>`,
    health: `<div class="sy4"><div><div><h4 class="gh4">Objets Invalides</h4><p class="gp c-red">Objets qui ne peuvent pas être exécutés (procédures, vues, triggers.)</p><div><p class="gp strong">Seuil critique: >0 objet invalide</p><p class="gp c-red">Action: Recompiler immédiatement</p></div></div><div><h4 class="gh4">Index Inutilisables</h4><p class="gp c-amber">Index marqués UNUSABLE suite à des opérations DDL ou partition maintenance.</p><div><p class="gp strong">Seuil critique: >0 index inutilisable</p><p class="gp c-amber">Action: ALTER INDEX...REBUILD</p></div></div><div><h4 class="gh4">Statistiques Obsolètes</h4><p class="gp c-yellow">Tables avec >10% de modifications depuis la dernière collecte de statistiques.</p><div><p class="gp strong">Seuil attention: >10% tables stale</p><p class="gp c-yellow">Action: DBMS_STATS.GATHER_SCHEMA_STATS</p></div></div><div><h4 class="gh4">Croissance Anormale</h4><p class="gp c-blue">Tables dont la taille augmente de >20% par semaine sans explication métier.</p><div><p class="gp strong">Seuil surveillance: >20%/semaine</p><p class="gp c-blue">Action: Analyser la cause</p></div></div></div></div>`,
    verification: `<div class="sy3"><div><div>Ces requêtes permettent de vérifier indépendamment les données affichées par oradbmon. Exécutez-les dans SQL*Plus ou SQL Developer.</div></div><div class="sql-block"><h5 class="sql-h5">Comptage par type d'objet</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT object_type, COUNT(*) as count
FROM dba_objects
WHERE owner = '&amp;schema_name'
GROUP BY object_type
ORDER BY count DESC;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Plus grandes tables</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT segment_name, ROUND(bytes/1024/1024,2) AS size_mb
FROM (
  SELECT segment_name, bytes
  FROM dba_segments
  WHERE owner = '&amp;schema_name'
    AND segment_type = 'TABLE'
  ORDER BY bytes DESC
) WHERE ROWNUM &lt;= 10;</pre></div></div><div class="sql-block"><h5 class="sql-h5">Utilisation des index</h5><div class="sql-pre-wrap"><button type="button" class="sql-copy" aria-label="Copier le SQL" title="Copier le SQL"><i class="pi pi-copy" aria-hidden="true"></i></button><pre>SELECT i.index_name, i.table_name, u.monitoring, u.used
FROM dba_indexes i
LEFT JOIN v$object_usage u ON i.index_name = u.index_name
WHERE i.owner = '&amp;schema_name'
ORDER BY u.used NULLS LAST;</pre></div></div></div>`,
    checklist: `<div><div class="sy6"><div><div>Cette checklist vous aide à maintenir vos objets Oracle en bonne santé. Suivez ces vérifications régulièrement pour éviter les incidents de production.</div></div><div><div class="gcheck-grp"><h4 class="gh4 c-blue"><i class="pi pi-clock" aria-hidden="true"></i>Vérifications Quotidiennes (5 min)</h4><p class="gp note">À faire chaque jour ouvré, idéalement le matin</p><div class="gcheck-rows"><div class="gcheck-row blue"><span class="gcheck-num">1</span><p class="gp">Vérifier les objets invalides (DBA_OBJECTS WHERE STATUS='INVALID')</p></div><div class="gcheck-row blue"><span class="gcheck-num">2</span><p class="gp">Contrôler les index UNUSABLE</p></div><div class="gcheck-row blue"><span class="gcheck-num">3</span><p class="gp">Recompiler les objets invalides si nécessaire</p></div><div class="gcheck-row blue"><span class="gcheck-num">4</span><p class="gp">\`Vérifier les alertes \${T.NAME}\`</p></div><div class="gcheck-row blue"><span class="gcheck-num">5</span><p class="gp">Consulter le tableau de bord Objets</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-orange"><i class="pi pi-wave-pulse" aria-hidden="true"></i>Vérifications Hebdomadaires (15 min)</h4><p class="gp note">À faire chaque lundi ou vendredi</p><div class="gcheck-rows"><div class="gcheck-row orange"><span class="gcheck-num">1</span><p class="gp">Analyser les statistiques obsolètes (STALE_STATS)</p></div><div class="gcheck-row orange"><span class="gcheck-num">2</span><p class="gp">Collecter les statistiques sur les tables modifiées</p></div><div class="gcheck-row orange"><span class="gcheck-num">3</span><p class="gp">Identifier les index inutilisés (V$OBJECT_USAGE)</p></div><div class="gcheck-row orange"><span class="gcheck-num">4</span><p class="gp">Vérifier la fragmentation des tables volumineuses</p></div><div class="gcheck-row orange"><span class="gcheck-num">5</span><p class="gp">Analyser les dépendances inter-schémas</p></div><div class="gcheck-row orange"><span class="gcheck-num">6</span><p class="gp">Documenter les changements de la semaine</p></div></div></div><div class="gcheck-grp"><h4 class="gh4 c-purple"><i class="pi pi-chart-line" aria-hidden="true"></i>Vérifications Mensuelles (30 min)</h4><p class="gp note">À faire en début de mois</p><div class="gcheck-rows"><div class="gcheck-row purple"><span class="gcheck-num">1</span><p class="gp">Audit complet des objets par schéma</p></div><div class="gcheck-row purple"><span class="gcheck-num">2</span><p class="gp">Analyse de croissance des tables</p></div><div class="gcheck-row purple"><span class="gcheck-num">3</span><p class="gp">Révision des synonymes publics</p></div><div class="gcheck-row purple"><span class="gcheck-num">4</span><p class="gp">Nettoyage des objets obsolètes</p></div><div class="gcheck-row purple"><span class="gcheck-num">5</span><p class="gp">Évaluation du partitionnement pour grandes tables</p></div><div class="gcheck-row purple"><span class="gcheck-num">6</span><p class="gp">Rebuild des index fragmentés (>30%)</p></div><div class="gcheck-row purple"><span class="gcheck-num">7</span><p class="gp">Rapport de santé global des objets</p></div></div></div><h4 class="gh4 c-emerald"><i class="pi pi-star" aria-hidden="true"></i>Conseils de Pro</h4><div class="gcheck-tips"><ul class="glist"><li>Automatisez ces vérifications avec des jobs DBMS_SCHEDULER</li><li>Intégrez les alertes oradbmon dans votre monitoring</li><li>Documentez chaque action de maintenance dans un log</li><li>Surveillez les triggers lourds qui impactent les DML</li></ul></div><div><div><p class="gp strong">Avec oradbmon</p><p>La plupart de ces vérifications sont automatisées ! Le tableau de bord Objets détecte les invalides, index UNUSABLE et statistiques obsolètes à chaque actualisation.</p></div></div></div></div></div>`,
    faq: `<div class="sy4"><div class="faq-item"><span class="faq-num">1</span><div class="faq-body"><p class="faq-q">C'est grave d'avoir 207 objets invalides ?</p><p class="gp">Cela dépend : si ce sont des objets système Oracle (SYS, SYSTEM, c'est souvent normal. Si ce sont des objets applicatifs, c'est critique - l'application peut retourner des erreurs.</p></div></div><div class="faq-item"><span class="faq-num">2</span><div class="faq-body"><p class="faq-q">Comment recompiler tous les objets invalides ?</p><p class="gp">Utilisez UTL_RECOMP : EXEC DBMS_UTILITY.COMPILE_SCHEMA('NOM_SCHEMA'; ou le script Oracle utlrp.sql pour tout recompiler.</p></div></div><div class="faq-item"><span class="faq-num">3</span><div class="faq-body"><p class="faq-q">Quelle différence entre REBUILD et REORGANIZE d'un index ?</p><p class="gp">REBUILD recrée complètement l'index (plus rapide, bloque moins. REORGANIZE réorganise en place (plus lent, moins d'espace requis). Utilisez REBUILD en général.</p></div></div><div class="faq-item"><span class="faq-num">4</span><div class="faq-body"><p class="faq-q">Quand partitionner une table ?</p><p class="gp">Envisagez le partitionnement si : table > 10GB, requêtes filtrées sur date/région, besoin de purge par période, ou maintenance par lots.</p></div></div><div class="faq-item"><span class="faq-num">5</span><div class="faq-body"><p class="faq-q">Que faire si une table grossit de 50% en 1 mois ?</p><p class="gp">Analysez : croissance légitime (nouveaux clients ou problème (logs non purgés, doublons). Vérifiez l'archivage et alertez si anormal.</p></div></div><div class="faq-item"><span class="faq-num">6</span><div class="faq-body"><p class="faq-q">Comment optimiser une table très volumineuse ?</p><p class="gp">Partitionnez par date ou clé métier, utilisez des index locaux, activez la compression, et assurez-vous que les statistiques sont collectées avec GRANULARITY=>'PARTITION'.</p></div></div><div class="faq-item"><span class="faq-num">7</span><div class="faq-body"><p class="faq-q">Pourquoi un index devient UNUSABLE ?</p><p class="gp">Un index devient UNUSABLE après certaines opérations DDL (ALTER TABLE MOVE, TRUNCATE PARTITION ou si SKIP_UNUSABLE_INDEXES=FALSE et qu'une erreur survient. Rebuild avec ALTER INDEX idx REBUILD.</p></div></div><div class="faq-item"><span class="faq-num">8</span><div class="faq-body"><p class="faq-q">À quelle fréquence collecter les statistiques ?</p><p class="gp">Pour les tables fortement modifiées : quotidiennement. Pour les autres : hebdomadairement. Oracle recommande de laisser le job AUTO_OPTIMIZER_STATS_COLLECTION actif.</p></div></div><div class="faq-item"><span class="faq-num">9</span><div class="faq-body"><p class="faq-q">Comment identifier un index non utilisé ?</p><p class="gp">Activez le monitoring avec ALTER INDEX index_name MONITORING USAGE, puis consultez V$OBJECT_USAGE après quelques semaines. Un index jamais utilisé peut être supprimé.</p></div></div><div class="faq-item"><span class="faq-num">10</span><div class="faq-body"><p class="faq-q">Quelle différence entre une vue et une vue matérialisée ?</p><p class="gp">Une vue est une requête stockée (exécutée à chaque accès. Une vue matérialisée stocke physiquement les résultats et peut être rafraîchie périodiquement - idéale pour le reporting.</p></div></div></div>`,
  },
}
