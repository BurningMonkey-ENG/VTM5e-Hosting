/** The first stop for the keyboard: past the menu, to the element with the id "content". */
export function SkipLink() {
  return (
    <a
      href="#content"
      className="sr-only bg-bone px-4 font-bold text-night focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20 focus:inline-flex focus:min-h-11 focus:items-center focus:px-4"
    >
      Skip to content
    </a>
  );
}
