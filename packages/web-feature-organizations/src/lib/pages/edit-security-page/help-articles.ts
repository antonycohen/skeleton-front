/** The help pages the security page links to. */
export type HelpArticle = 'scimGroupMapping';

/**
 * Where a help page lives: under the product's documentation (`VITE_DOCUMENTATION_URL`), `null`
 * when none is configured, and the link is then left out. Read at call time, so that a test can set
 * the variable. Give an article its own path here once the documentation has one.
 */
export const helpArticleUrl = (article: HelpArticle): string | null => {
  const documentationUrl = import.meta.env['VITE_DOCUMENTATION_URL'];
  if (!documentationUrl) return null;
  switch (article) {
    case 'scimGroupMapping':
      return documentationUrl;
  }
};
