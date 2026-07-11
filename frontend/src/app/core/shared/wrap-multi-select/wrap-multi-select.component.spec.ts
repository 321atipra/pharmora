import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WrapMultiSelectComponent } from './wrap-multi-select.component';

describe('WrapMultiSelectComponent', () => {
  let component: WrapMultiSelectComponent;
  let fixture: ComponentFixture<WrapMultiSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WrapMultiSelectComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(WrapMultiSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
