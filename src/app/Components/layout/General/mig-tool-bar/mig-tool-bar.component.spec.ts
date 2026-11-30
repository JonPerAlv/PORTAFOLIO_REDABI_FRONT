import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MIGToolBarComponent } from './mig-tool-bar.component';

describe('MIGToolBarComponent', () => {
  let component: MIGToolBarComponent;
  let fixture: ComponentFixture<MIGToolBarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MIGToolBarComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(MIGToolBarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
