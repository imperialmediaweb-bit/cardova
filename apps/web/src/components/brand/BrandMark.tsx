/**
 * Cardova logo: one row of a lobby directory board —
 * the name, a dotted leader, and the brass tag it points to.
 */
export default function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span className={`cv-mark cv-mark--${size}`} aria-label="Cardova">
      <span className="cv-mark__name" aria-hidden="true">
        CARDOVA
      </span>
      <span className="cv-mark__lead" aria-hidden="true" />
      <span className="cv-mark__tag" aria-hidden="true">
        YOU
      </span>
    </span>
  );
}
