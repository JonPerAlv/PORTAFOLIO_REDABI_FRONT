import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MIGSideNavComponent } from './mig-side-nav.component';

describe('MIGSideNavComponent', () => {
  let component: MIGSideNavComponent;
  let fixture: ComponentFixture<MIGSideNavComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MIGSideNavComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(MIGSideNavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
