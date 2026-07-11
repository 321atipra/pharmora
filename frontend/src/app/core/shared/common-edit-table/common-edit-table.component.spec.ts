import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommonEditTableComponent } from './common-edit-table.component';

describe('CommonEditTableComponent', () => {
  let component: CommonEditTableComponent;
  let fixture: ComponentFixture<CommonEditTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommonEditTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CommonEditTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
