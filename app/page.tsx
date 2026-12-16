import { defaultLocale } from "@/lib/i18n";
import { getProfile } from "@/lib/profile";

const target = `/${defaultLocale}/`;

// Static export has no server redirects: send visitors to the default language.
export default function RootRedirect() {
  return (
    <html lang={defaultLocale}>
      <head>
        <title>{getProfile(defaultLocale).name}</title>
        <meta httpEquiv="refresh" content={`0; url=${target}`} />
        <link rel="canonical" href={target} />
        <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(target)})` }} />
      </head>
      <body>
        <a href={target}>Continue / Συνέχεια</a>
      </body>
    </html>
  );
}
