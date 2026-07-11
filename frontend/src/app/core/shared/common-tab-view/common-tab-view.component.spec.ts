import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommonTabViewComponent } from './common-tab-view.component';

describe('CommonTabViewComponent', () => {
  let component: CommonTabViewComponent;
  let fixture: ComponentFixture<CommonTabViewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonTabViewComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CommonTabViewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
