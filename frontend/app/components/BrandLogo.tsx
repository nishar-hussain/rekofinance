import "./brand-logo.css";

export default function BrandLogo() {
  return (
    <span className="brand-logo" aria-hidden="true">
      <img className="brand-logo-mark" src="/brand/reko-icon.png" alt="" width={30} height={30} />
      <span className="brand-logo-name">Reko Finance</span>
    </span>
  );
}
