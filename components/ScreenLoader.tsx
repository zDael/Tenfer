import styles from "./ScreenLoader.module.css";

/**
 * Estado de espera de tela inteira.
 *
 * Sem texto e sem spinner girando: em sessões curtas de estudo um spinner
 * chama mais atenção do que a espera merece. Três pontos pulsando bastam,
 * e o `prefers-reduced-motion` desliga a pulsação.
 */
export function ScreenLoader({ label = "Carregando" }: { label?: string }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <span className={styles.dots} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="ee-visually-hidden">{label}</span>
    </div>
  );
}
