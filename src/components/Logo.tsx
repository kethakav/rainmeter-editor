import { LOGO_PATH } from "./logoPath";

/**
 * The logo next to the name, in the text's color and size. Put it in an
 * `items-baseline` row with `gap-[0.38em]`: the ball then lines up with the
 * capitals and the flames rise above them.
 */
const Logo = () => (
  <svg
    viewBox="6 6 88 87.16"
    fill="currentColor"
    aria-hidden="true"
    className="relative top-[0.045em] h-[1.117em] w-[1.128em] shrink-0 overflow-visible"
  >
    <path fillRule="evenodd" d={LOGO_PATH} />
  </svg>
);

export default Logo;
