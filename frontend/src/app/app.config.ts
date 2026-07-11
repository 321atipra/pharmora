import { ApplicationConfig } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withEnabledBlockingInitialNavigation,
} from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeng/themes/aura';
import { definePreset } from '@primeng/themes';
import {
  provideTranslateService,
  TranslateLoader,
  TranslationObject,
  provideTranslateLoader,
} from '@ngx-translate/core';
import { DialogService } from 'primeng/dynamicdialog';
import { MessageService } from 'primeng/api';
import { Observable, from } from 'rxjs';
import { routes } from './app.routes';

function deepMerge(
  target: TranslationObject,
  source: TranslationObject,
): TranslationObject {
  const result: TranslationObject = { ...target };
  for (const key of Object.keys(source)) {
    const srcVal = source[key];
    const tgtVal = result[key];
    if (
      srcVal &&
      typeof srcVal === 'object' &&
      !Array.isArray(srcVal) &&
      tgtVal &&
      typeof tgtVal === 'object'
    ) {
      result[key] = deepMerge(tgtVal as TranslationObject, srcVal);
    } else {
      result[key] = srcVal;
    }
  }
  return result;
}

let manifestPromise: Promise<string[]> | null = null;

class FetchTranslateLoader implements TranslateLoader {
  getTranslation(lang: string): Observable<TranslationObject> {
    manifestPromise ??= fetch('assets/i18n/manifest.json').then(
      (r) => r.json() as Promise<string[]>,
    );
    return from(
      manifestPromise
        .then((files) =>
          Promise.all(
            files.map((f) =>
              fetch(`assets/i18n/${lang}/${f}.json`).then(
                (r) => r.json() as Promise<TranslationObject>,
              ),
            ),
          ),
        )
        .then((results) =>
          results.reduce<TranslationObject>(
            (acc, curr) => deepMerge(acc, curr),
            {},
          ),
        ),
    );
  }
}

const MedicoPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{blue.50}',
      100: '{blue.100}',
      200: '{blue.200}',
      300: '{blue.300}',
      400: '{blue.400}',
      500: '{blue.500}',
      600: '{blue.600}',
      700: '{blue.700}',
      800: '{blue.800}',
      900: '{blue.900}',
      950: '{blue.950}',
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    DatePipe,
    MessageService,
    DialogService,
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled',
      }),
      withEnabledBlockingInitialNavigation(),
    ),
    provideAnimations(),
    providePrimeNG({
      theme: {
        preset: MedicoPreset,
        options: { darkModeSelector: '.app-dark' },
      },
    }),
    provideTranslateService({
      fallbackLang: 'en',
      lang: 'en',
      loader: provideTranslateLoader(FetchTranslateLoader),
    }),
  ],
};
