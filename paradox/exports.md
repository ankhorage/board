# Public API

## boardWebsiteRecognition

Kind: `function`
Module: `src/features/recognition-boarding/boardWebsiteRecognition.ts`
Source: `src/features/recognition-boarding/boardWebsiteRecognition.ts:27:1`

Boards a pre-recognized website document into a reviewable `AppManifest` draft with explicit diagnostics.

### Signatures

- `(input: unknown) => RecognitionBoardingResult`
  - input: `unknown`
  - returns: `RecognitionBoardingResult`

## boardWebsiteUrlAsync

Kind: `function`
Module: `src/features/recognition-boarding/boardWebsiteUrlAsync.ts`
Source: `src/features/recognition-boarding/boardWebsiteUrlAsync.ts:9:1`

Crawls a public URL, recognizes it through Rules Design and boards only the resulting document.

### Signatures

- `(url: string) => Promise<RecognitionBoardingResult>`
  - url: `string`
  - returns: `Promise<RecognitionBoardingResult>`

## RecognitionBoardingDiagnostic

Kind: `type`
Module: `src/types/recognitionBoarding.ts`
Source: `src/types/recognitionBoarding.ts:11:1`

One actionable finding about content that could not be mapped faithfully.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| code | property | `string` | yes |  |
| message | property | `string` | yes |  |
| nodeId | property | `string \| undefined` | no |  |
| pageId | property | `string \| undefined` | no |  |
| severity | property | `"error" \| "info" \| "warning"` | yes |  |
| sourceRefs | property | `readonly string[] \| undefined` | no |  |

## RecognitionBoardingNodeProvenance

Kind: `type`
Module: `src/types/recognitionBoarding.ts`
Source: `src/types/recognitionBoarding.ts:21:1`

Round-trip identity of one mapped UiNode back to its recognition and source evidence.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| componentType | property | `string` | yes |  |
| confidence | property | `number` | yes |  |
| nodeId | property | `string` | yes |  |
| responsive | property | `readonly WebsiteResponsiveVariant[]` | yes |  |
| sourceRefs | property | `readonly string[]` | yes |  |
| status | property | `"recognized" \| "unresolved"` | yes |  |

## RecognitionBoardingPlan

Kind: `type`
Module: `src/types/recognitionBoarding.ts`
Source: `src/types/recognitionBoarding.ts:52:1`

Reviewable app draft produced from a pre-recognized website document.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| diagnostics | property | `readonly RecognitionBoardingDiagnostic[]` | yes |  |
| kind | property | `"recognition-boarding-plan"` | yes |  |
| manifest | property | `AppManifest` | yes |  |
| provenance | property | `RecognitionBoardingProvenance` | yes |  |
| version | property | `1` | yes |  |

## RecognitionBoardingProvenance

Kind: `type`
Module: `src/types/recognitionBoarding.ts`
Source: `src/types/recognitionBoarding.ts:40:1`

Recognition evidence retained for debugging because AppManifest has no slot for it.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| designTokens | property | `readonly WebsiteDesignToken[]` | yes |  |
| documentId | property | `string` | yes |  |
| media | property | `readonly WebsiteRecognizedMedia[]` | yes |  |
| observedDocumentId | property | `string` | yes |  |
| recognizedAt | property | `string` | yes |  |
| screens | property | `readonly RecognitionBoardingScreenProvenance[]` | yes |  |
| site | property | `WebsiteSite` | yes |  |
| source | property | `WebsiteSource` | yes |  |

## RecognitionBoardingResult

Kind: `unknown`
Module: `src/types/recognitionBoarding.ts`
Source: `src/types/recognitionBoarding.ts:61:1`

Outcome of boarding unvalidated recognition input.

## RecognitionBoardingScreenProvenance

Kind: `type`
Module: `src/types/recognitionBoarding.ts`
Source: `src/types/recognitionBoarding.ts:31:1`

Round-trip identity of one mapped screen.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| nodes | property | `readonly RecognitionBoardingNodeProvenance[]` | yes |  |
| pageId | property | `string` | yes |  |
| path | property | `string` | yes |  |
| screenId | property | `string` | yes |  |
| url | property | `string` | yes |  |

## renderRecognitionBoardingPlan

Kind: `function`
Module: `src/features/recognition-boarding/renderRecognitionBoardingPlan.ts`
Source: `src/features/recognition-boarding/renderRecognitionBoardingPlan.ts:4:1`

Renders a boarding plan as deterministic, newline-terminated JSON.

### Signatures

- `(plan: RecognitionBoardingPlan) => string`
  - plan: `RecognitionBoardingPlan`
  - returns: `string`
