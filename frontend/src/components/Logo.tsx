import Image from "next/image";

/** The logo, cropped to its circle. Decorative, as the page title is next to it. */
export const Logo = ({ className }: { className: string }) => (
  <span className={`block shrink-0 overflow-hidden rounded-full ${className}`}>
    <Image
      src="/logo.png"
      alt=""
      width={460}
      height={460}
      unoptimized
      priority
      className="scale-150"
    />
  </span>
);
