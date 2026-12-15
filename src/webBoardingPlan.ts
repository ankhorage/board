export interface WebBoardingDiagnostic {
  readonly code: string;
  readonly message: string;
  readonly severity: 'error' | 'info' | 'warning';
}

interface WebBoardingSource {
  readonly kind: 'website';
  readonly url: string;
  readonly fetchedUrl?: string;
}

interface WebBoardingAppSuggestion {
  readonly suggestedName: string;
  readonly suggestedSlug: string;
}

export interface WebBoardingRoute {
  readonly headings: readonly string[];
  readonly path: string;
  readonly sections: readonly string[];
  readonly sourceUrl: string;
  readonly description?: string;
  readonly title?: string;
}

export interface WebBoardingObservedLink {
  readonly href: string;
  readonly sameOrigin: boolean;
  readonly label?: string;
}

export interface WebBoardingPlan {
  readonly app: WebBoardingAppSuggestion;
  readonly diagnostics: readonly WebBoardingDiagnostic[];
  readonly kind: 'web-boarding-plan';
  readonly observedLinks: readonly WebBoardingObservedLink[];
  readonly routes: readonly [WebBoardingRoute];
  readonly source: WebBoardingSource;
  readonly version: 1;
}
