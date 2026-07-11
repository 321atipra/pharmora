import { LoaderService } from '@/core/service/loader.service';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-custom-loader',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  templateUrl: './custom-loader.component.html',
  styleUrls: ['./custom-loader.component.scss'],
})
export class CustomLoaderComponent {
  isLoading = false;

  private readonly loaderService = inject(LoaderService);
  private readonly cdRef = inject(ChangeDetectorRef);

  constructor() {
    this.loaderService.loader$
      .pipe(takeUntilDestroyed())
      .subscribe((loading: boolean) => {
        this.isLoading = loading;
        this.cdRef.detectChanges();
      });
  }
}
