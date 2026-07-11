import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class LoaderService {
  private count = 0;
  public loaderSubject = new BehaviorSubject<boolean>(false);

  loader$: Observable<boolean> = this.loaderSubject.asObservable();

  show(): void {
    this.count++;

    if (this.count === 1) {
      this.loaderSubject.next(true); // only emit when first request starts
    }
  }

  hide(): void {
    if (this.count > 0) {
      this.count--;
    }

    if (this.count === 0) {
      this.loaderSubject.next(false); // hide only when all requests complete
    }
  }

  reset(): void {
    this.count = 0;
    this.loaderSubject.next(false);
  }
}
