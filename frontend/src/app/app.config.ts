import { ApplicationConfig, Injectable } from '@angular/core';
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
} from '@ngx-translate/core';
import { DialogService } from 'primeng/dynamicdialog';
import { MessageService } from 'primeng/api';
import { Observable, from } from 'rxjs';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './core/service/auth.interceptor';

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

@Injectable()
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

// Align PrimeNG's primary palette with the MEDICO brand teal
// (--app-primary #14b8a6 = teal.500, --app-primary-dark #0d9488 = teal.600).
const MedicoPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{teal.50}',
      100: '{teal.100}',
      200: '{teal.200}',
      300: '{teal.300}',
      400: '{teal.400}',
      500: '{teal.500}',
      600: '{teal.600}',
      700: '{teal.700}',
      800: '{teal.800}',
      900: '{teal.900}',
      950: '{teal.950}',
    },
    // Filled primary controls (buttons, selected states) use the darker
    // brand green (--app-primary-dark), matching the Sell Medicines design.
    colorScheme: {
      light: {
        primary: {
          color: '{primary.600}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.700}',
          activeColor: '{primary.800}',
        },
      },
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
    provideHttpClient(withInterceptors([authInterceptor])),
    providePrimeNG({
      theme: {
        preset: MedicoPreset,
        options: { darkModeSelector: '.app-dark' },
      },
    }),
    provideTranslateService({
      fallbackLang: 'en',
      lang: 'en',
      // Explicit provider, NOT provideTranslateLoader(FetchTranslateLoader):
      // that helper picks useClass vs useFactory via /^class\s/ on the
      // function source, which minified output ("class{...}") fails — the
      // loader then gets called without `new` and prod builds die with
      // "Class constructor cannot be invoked without 'new'".
      loader: { provide: TranslateLoader, useClass: FetchTranslateLoader },
    }),
  ],
};
