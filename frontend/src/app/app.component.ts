import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {
  constructor() {
    const translate = inject(TranslateService);
    translate.setFallbackLang('en');
    // use the language chosen on the login screen (persisted), default English
    translate.use(localStorage.getItem('app.lang') ?? 'en');
  }
}
